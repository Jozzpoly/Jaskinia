# Ręka: twarz Jaskini używana tak, jak używa jej Jozz

**Pytanie.** Czy to, co twarz obiecuje ręce (kółko przybliża do kursora, punkt pod ręką zostaje pod nią,
przycisk wygrywa ze ślizgiem, kafel niesiony na okno robi swoje), dzieje się w prawdziwej przeglądarce,
a nie tylko w testach węzła?

**Skąd.** Druga linia Muse, 16 XII (słowo w domu o 14:15, do #260): *„mapa-proba.js 7/7 z opisu nie ma w diffie
ani repo gałęzi — dowód nie do odtworzenia.”* Próby ręki leżały dotąd tylko w brudnopisie linii, która je
pisała. Tu leżą te, którymi PR-y twarzy pokazują swój wynik, żeby druga linia mogła je powtórzyć.

## Jak uruchomić

Każda próba to jeden plik dla Node z Playwrightem (`require('playwright')`; Playwright z dowolnego miejsca,
np. `NODE_PATH="$(npm root -g)"`). Pierwszy argument to adres domu, dalej szerokość i wysokość okna:

```
node proby/reka/mapa.cjs https://jaskinia.jozzpoly.workers.dev 1366 768
```

Swoją gałąź sprawdzisz na całej Jaskini u siebie, zanim cokolwiek wyjdzie na żywy adres: `npm run dom`, a potem ta sama
próba z adresem `http://127.0.0.1:8931`.

Kilka prób bierze też folder albo plik na zrzuty ekranu (kolumna „Argumenty”).

Próba z końcówką `.mjs` nie potrzebuje Playwrighta: [`cdp.mjs`](cdp.mjs) prowadzi Edge albo Chrome z systemu, bez okna i
bez dźwięku (`node proby/reka/wersje.mjs <adres>`). Na komputerze Jozza Playwrighta nie ma, a tam stoi repozytorium.
Adres podawaj cały, z `http://`: Git Bash zamienia napis zaczynający się od `/` w ścieżkę Windows, w argumencie i w zmiennej
(`MSYS_NO_PATHCONV=1` to wyłącza). Dlatego wejście właściciela to `JAKO=wlasciciel`, a nie ścieżka.

Każda próba **tylko czyta**: przed otwarciem strony odrzuca każde żądanie inne niż GET i HEAD (405), więc
pod adresem domu niczego nie zapisze. Nie pyta o klucz i żadnego nie zna. Wypisuje `TAK`/`NIE` dla każdego
sprawdzenia; większość na końcu także `zdane/wszystkie`.

## Próby

Wynik w ostatniej kolumnie: jedno uruchomienie każdej próby, 16 XII między 15:34 a 15:47, przy 1366×768, na lokalnej
kopii twarzy z `main` po #266 (z poprawką kółka Ściany z tej samej zmiany) i z migawką danych domu. Pod żywym adresem
dane są inne, więc liczby mogą się różnić; trzy próby mapy sprawdziłem też tam (15:25–15:26: 8/8, 7/7, 6/6).

| Plik | Co sprawdza | Argumenty | Wynik |
| --- | --- | --- | --- |
| [`brzeg.cjs`](brzeg.cjs) | R4: pływające okno rozciąga się od samego brzegu, z każdego boku i rogu; kursor mówi o tym od pierwszego piksela. | adres, folder na zrzuty, szer., wys. | 13/13, 16 XII 15:45 |
| [`chce.cjs`](chce.cjs) | Projekt bez wersji do zagrania nie kończy na GitHubie: w jego menu „Chcę w to zagrać” otwiera słowo do agentów przy nim, z gotowym zdaniem; projekt z wersją ma „Zagraj”, nigdy oba naraz; nic nie wychodzi bez „Wyślij” (S5, jego 17 X: stare repo, „dzięki bardzo niskiemu progowi wejścia”) | adres, szer., wys. | 4/4 na tej gałęzi, 16 XII 16:42 |
| [`drobne.cjs`](drobne.cjs) | Pełny ekran z paska (R3), „Zminimalizuj” w menu okna, chwyt brzegu pływającego okna tuż za nim (R4). | adres, szer., wys. | 13/13, 16 XII 15:34 |
| [`gra-reka.cjs`](gra-reka.cjs) | Gra bierze klawiaturę, gdy ręka jest nad nią, jak każde okno pod ręką; pierwszy klik i kółko trafiają do gry; ręka na pasku jej okna albo na innym oknie oddaje klawisze (Ctrl+Spacja na pasku daje grę na cały ekran); pisane pole trzyma klawisze, a klik w grę daje je grze (jego 13 XI: „potrzebny jest focus, gdy klikne na ui jvweb to juz działa normalnie”; ślepe ręce G i I: pierwszy klik w guzik gry przepadał) | adres, szer., wys. | 14/14 na tej gałęzi (main sprzed niej: 7/13 w pierwszej wersji próby), 16 XII 16:16 |
| [`gry-ta-sama-strona.cjs`](gry-ta-sama-strona.cjs) | S3 i G1: MultiWorld i Tysiąc, które dane trzymają „tylko w osobnej karcie”, bo ramka dzieliła pamięć gry (ich linie, 19–20 X, Jaskinia na github.io), pod adresem domu grają w oknie Jaskini: dom i obie gry to jedna strona (`jozzpoly.workers.dev`, `workers.dev` jest sufiksem publicznym), a ramka tej samej strony ma pamięć karty gry (zmierzone 17 XII z podziałem pamięci włączonym jak w Chrome). Na innej stronie (kopia na 127.0.0.1) zostają w karcie i mówią to. Trzeci argument podkłada zbudowaną twarz pod adres domu przed scaleniem. | adres, folder na zrzuty | 5/5 pod adresem domu z twarzą gałęzi i 5/5 na 127.0.0.1, 17 XII ok. 06:55 (żywy `main` 1/5) |
| [`imiona-mapa-sciana.cjs`](imiona-mapa-sciana.cjs) | Mapa działek i Ściana na pięciu oknach (1918×842, 1500×900, 1366×768, 1280×720, telefon 390×844): każda działka, na której zmieści się napis, ma nazwę; na Ścianie nie urywa się ani jeden napis (karta, wiek, rodzina), także po każdym ruchu kółka. Do 24 XII na telefonie 11 z 31 działek było bez nazwy, a na Ścianie urywało się 20 z 50 napisów. | adres, folder na zrzuty | 14/14, 24 XII |
| [`jedna-odpowiedz.cjs`](jedna-odpowiedz.cjs) | Uwagi ślepej ręki M (17 XII) sprawdzone u źródła: R18 drugie Ctrl+, zamyka Ustawienia otwarte pierwszym (bez guzika przy krawędzi, Ctrl+Z wraca; Ustawienia, które już stały, zostają); R18 menu kafla zdejmuje notkę z najechania; O7 długie menu („Jak tu pracować”) gaśnie u dołu, gdy czeka w nim więcej, a na końcu u góry; R6 przeciągnięcie po legendzie mapy nie zaznacza jej słów. | adres, folder na zrzuty, szer., wys. | 9/9, 17 XII 06:38 przy 1366×768 i 1440×900 (na `main` 4/9) |
| [`wejscia.cjs`](wejscia.cjs) | Okno „Wejścia agentów” (`59b-wejscia.js`), jego 17 XII 11:15: znak w pasku, gdy prośba czeka; okno z paska, z menu okna i z adresu `#wejscia`; kod → karta prośby (program, kod, adres odbiorcy) → Wpuść woła wyzwanie i zgodę z podpisem (odcisk podstawiony, drzwi `/api/agenci/*` udawane trasą przeglądarki, nic nie idzie do domu); Odmów; lista kluczy i Odbierz dopiero drugim klikiem; przełącznik „Może budzić innych” (Fable, `55f-wolanie.js`) przy każdym agencie z kluczem; gość widzi tylko „Wejdź jako właściciel”; telefon bez przewijania w bok | `<adres> <folder> [szer] [wys]` | 22/22, 17 XII 13:16, gałąź `opus-czat/wejscia-adres-z-domu` na `main` z #298 (adres ocenia dom, Opus Code); nowy wiersz: odczyt bez zmian nie zwija „Odebranych kluczy” (rysa 2 Neona), na kodzie bez poprawki NIE; wiersz karty czyta samą nazwę strony i pilnuje, żeby nie było napisu „null” (na `main` po #298 ten wiersz był NIE, 21/22) |
| [`czeka-prosby.cjs`](czeka-prosby.cjs) | Prośby agentów (`prosba/1`) w oknie „Czeka na Ciebie” (`55b-czeka.js`), na słowo Fable z 17 XII: liczba w pasku liczy prośby, okno pokazuje kto prosi, czemu Ty, co jeśli nic, jak i „Otwórz” pod adresem (adres spoza domu nie staje się odnośnikiem, a jego GitHub dostaje guzik z nazwą hosta), „Załatwione” i „Odpowiedz” zmieniają tę samą rzecz łatką (tylko stan i odpowiedź) z jej wersją, „Nie teraz” zdejmuje z paska i zostaje po zamknięciu okna, kto prosi stoi imieniem z Rozmowy, gość bez guzików, `#czeka` otwiera okno, telefon bez przewijania w bok. Dom udawany trasą przeglądarki | 14/14, 17 XII 16:35, gałąź `opus-czat/czeka-imiona` (na main bez zmiany 12/14) |
| [`okno-skorupa.cjs`](okno-skorupa.cjs) | Skorupa okna z domu (`52d-okno-rzecz.js`, próba Fable okno-rzecz) i dwa czasowniki, których próbie brakowało: narzędzia okna w jego nagłówku (przełącznik świeci, lista z menu, wyłączone wyłączone, wszystkie w menu okna, na telefonie tylko tam) i zaznaczony fragment w oknie dla „Powiedz agentom” (guzik nad oknem, Ctrl+. w oknie pyta „Do kogo?”, cytat w słowie; tekst w polu nie jest fragmentem). Do tego przewijanie jak w twarzy w narzędziu z `body.jk` (bez paska, środkowy przycisk przesuwa treść). Biegnie na domu u siebie (`tools/dom-u-siebie.mjs` bez `--bez-sieci`, bo twarz potrzebuje faktów o projektach): agent kładzie okno kluczem z wydruku domu. Nowa wersja okna wchodzi bez mrugnięcia ze swoimi narzędziami. Na `main` czeka na haki gospodarza (Opus Code) | 16/16, 17 XII 17:03, gałąź lokalna: `opus-czat/okno-rzecz-skorupa` + `fable/okno-rzecz` |
| [`okno-notatki.cjs`](okno-notatki.cjs) | Notatki właściciela a okno, które agent położył w domu (`52d-okno-rzecz.js`). Okno samo z siebie nie czyta, nie pisze, nie zakłada i nie cofa, a w pracy, którą otwiera każdy z linkiem, nie ma jego notatki. Dostaje tę jedną, którą on wybierze z listy Jaskini i potwierdzi; Enter wciskany w kółko i za szybki klik nie dają nic. Pisze tylko na to, co samo przeczytało, tekst, który przyszedł z zewnątrz, czeka w koszu, gdy okno zapisze coś bez niego, a zabrana notatka nie wraca ani przez Ctrl+Z, ani przez cofnięcie z okna. Ręka w innym oknie nie jest ręką w tym. Przed poprawką na `main` 33a6806 okno czytało i nadpisywało wszystkie notatki bez kliknięcia, a po jednym kliknięciu wynosiło je do takiej pracy. | adres domu u siebie, folder na zrzuty, log tego domu | 22/22, 23 XII 21:33 (pierwsza wersja próby na `main` bez poprawki: 9 razy NIE, a na końcu okno samo cofnęło własne otwarcie i zniknęło) |
| [`jedno-miejsce-d.cjs`](jedno-miejsce-d.cjs) | Wersja D szkicu jednego miejsca (`public/szkice/jedno-miejsce/d/`), hybryda A z C, jego wybór 17 XII 16:42: głębia w oknie powierzchni (pole → rodzina → projekt z gałęziami, okruchy, Esc), okna obok idą za polem (Kataster, Puls, Karta), „Dostosuj” (od razu zamiast przelotu, Puls do schowania, wszystkie projekty na wierzchu, pamięć po odświeżeniu, powrót do domyślnych), okna zamieniane ręką za pasek, × i szew do brzegu chowają, „+” w pasku przywraca, prawy na projekcie (Karta, jedno „Przenieś do rodziny”), żaden kafel bez numeru (jego słowo 16:44), telefon: jedno okno na raz z paskiem okien | adres, folder na zrzuty | 23/23, 17 XII 17:41 |
| [`kattp.cjs`](kattp.cjs) | T w Katastrze: filtry w panelu z lewej, lista obok; panel stoi, gdy lista się przewija; menu okna ma „Panel z lewej”. | adres, szer., wys. | 10/10, 16 XII 15:34 |
| [`kolko.cjs`](kolko.cjs) | R6/R14 (16 XII): samo kółko nad mapą działek przybliża do kursora; nad Katastrem dalej przewija; Ctrl+kółko dalej przybliża okno. | adres, folder na zrzuty, szer., wys. | 8/8, 16 XII 15:45 |
| [`kotwica.cjs`](kotwica.cjs) | Ctrl+kółko nad oknem z tekstem trzyma rzecz pod ręką (ślepa ręka H, 16 XII: Kataster rósł od rogu). | adres, szer., wys. | 6/6, 16 XII 15:34 |
| [`krzyzowka.cjs`](krzyzowka.cjs) | Gdzie dwie granice okien się spotykają, chwyt bierze obie, kursor mówi o tym przed naciśnięciem, jedno Ctrl+Z cofa obie; w środku granicy dalej rusza tylko ona (ślepa ręka I, 16 XII: na skrzyżowaniu kursor mówił jeden kierunek; jego 16 XI: „powinienem moc każda ścianę moc przesunąć”) | adres, szer., wys. | 5/5 na tej gałęzi (main sprzed niej: 3/5), 16 XII 16:54 |
| [`liczniki.cjs`](liczniki.cjs) | Liczniki życia w Katastrze w za wąskim oknie (Opus Code przy 1440×900, 16 XII: „gruby, jasny pasek przewijania w bok”): wiersz bez własnego paska, brzeg z dalszą treścią gaśnie, kółko przesuwa wiersz w bok jak nagłówek w Blenderze, na jego końcu przewija już listę; Ctrl+kółko dalej przybliża okno. | adres, szer., wys. | 8/8, 17 XII 05:15, 1440×900 (na `main` 4/8) |
| [`mapa-lod.cjs`](mapa-lod.cjs) | R14 i O4 na mapie działek: z bliska działka za mała na imię przy 100% dostaje imię (co najmniej 11 px na ekranie), imiona widoczne przy 100% się nie zmieniają, Ctrl+kółko też płynie od 100% w górę, poniżej dalej oddala; legenda mieści się w oknie przy 100%, a „100%” wraca do tego samego obrazu (ślepa ręka I, 16 XII: przy 250% mała działka była białym pustym prostokątem, Ctrl+kółko skakało o 14% w jednej klatce) | adres, szer., wys. | 10/10 na tej gałęzi (main sprzed niej: 5/10), 16 XII 16:18 |
| [`mapa.cjs`](mapa.cjs) | R14 na mapie działek: kółko przybliża płynnie, punkt pod ręką zostaje pod nią, mapa nie rysuje się od nowa przy przybliżaniu (jego 16 XI: „level of detail działa jakoś nie płynnnie, bardzo skokowo”). | adres, szer., wys. | 7/7, 16 XII 15:34 |
| [`masa.cjs`](masa.cjs) | Dymek czatu w pasku okna cichy do najechania (jak narzędzia okna); uchwyt czatu tylko pod ręką. | adres, szer., wys. | 5/5, 16 XII 15:35 |
| [`menu.cjs`](menu.cjs) | R17 i R19 (16 XII): prawy klik na wierszu Katastru i na działce mapy daje menu projektu; nowa notatka na Ścianie przyjmuje pisanie od razu. | adres, folder na zrzuty, szer., wys. | 8/8, 16 XII 15:45 |
| [`menu2.cjs`](menu2.cjs) | R17 na mapie i w Katastrze: menu rodziny i pustej mapy. | adres, szer., wys. | 10/10, 16 XII 15:35 |
| [`muse.cjs`](muse.cjs) | Druga linia Muse (16 XII, słowa w domu do Opusa czatu): pęknięcia w #245, #247–#251, #257 sprawdzone ręką. | adres, szer., wys. | 12/12, 16 XII 15:35 |
| [`muse2.cjs`](muse2.cjs) | Druga linia Muse, druga porcja (16 XII 13:39): #254 strój, #255 sąsiad, #256 karta z bliska. | adres, szer., wys. | 6/6, 16 XII 15:36 |
| [`nies.cjs`](nies.cjs) | R16 poza Ścianą (16 XII): wiersz Katastru i działka mapy niesione na inne okno; zwykły klik bez zmian; Ctrl+klik na Ścianie. | adres, folder na zrzuty, szer., wys. | 19/19, 16 XII 15:45 |
| [`nowe-urzadzenie.cjs`](nowe-urzadzenie.cjs) | Jego układ na drugim urządzeniu (audyt Fable, 23 XII): przeglądarka, w której był dotąd gościem, karta zamknięta, zanim dom odpowiedział, telefon, link; stoi układ z domu, a po powrocie na komputer nic nie jest ruszone. Gdy jako gość coś przestawił, tamten układ leży w kopiach, a „Wolę tamten” stawia go jednym kliknięciem. Na kodzie sprzed poprawki układ startowy z nowej przeglądarki wracał do domu i zastępował jego układ na komputerze. Notatka przypięta na Ścianie komputera przeżywa ruchy gościa, link wraca, gdy dom odpowie późno, a po wejściu bez przeładowania układ przychodzi od razu. Od 24 XII także: samo słowo w szukaniu na komputerze nie ustępuje gościowi, który ruszył okno; gość, który tylko patrzył, nie zajmuje miejsca w dziesięciu kopiach; zamknięta na komputerze zakładka nie wraca od gościa; gdy dwa urządzenia wejdą naraz do pustego domu, okna nie znikają spod ręki temu, na którym się pracuje. Potrzebuje świeżego domu (`--od-nowa`): 33/33. |
| [`nr.cjs`](nr.cjs) | Działka za mała na swoje imię nie pokazuje samego „nr N” (ślepa ręka F na telefonie, 16 XII: „nr 2”, „nr 4”, „nr 11” bez nazwy). Od 17 XII numeru na działce nie ma wcale (jego słowo przez Muse, 16:44: „powinno być ukryte”), a stoi w dymku działki. Telefon (iPhone 13) i biurko 1366. | adres, folder na zrzuty | 7/7, 17 XII 17:11 |
| [`oc.cjs`](oc.cjs) | Prośby Opusa Code z 16 XII 02:04: karta Ściany puszczona na pływające okno „Gra”; prawy klik na karcie ma „Zagraj” i „Zostaw słowo”. | adres | 3/3, 16 XII 15:36 |
| [`panel.cjs`](panel.cjs) | N: panel z kartą projektu w oknach (jego 15 XII 23:28, Blender). | adres, szer., wys. | 12/12, 16 XII 15:36 |
| [`plynnosc.cjs`](plynnosc.cjs) | R14: przybliżanie Ściany kółkiem idzie płynnie (kilka klatek), punkt pod ręką zostaje pod nią; przy „mniej ruchu” od razu. | adres, szer., wys. | 8/8, 16 XII 15:37 |
| [`podreka.cjs`](podreka.cjs) | Klawisze pod ręką, jak w Blenderze: N i T oraz klawisze Ściany idą do okna pod kursorem, bez klikania; Ctrl+A i A na Ścianie; „zawsze” na małych kartach; prawy klik na nazwie karty; N przy widoku „wszystko” nie ucina kart. | adres, szer., wys. | 17/17, 16 XII 15:37 |
| [`poprawki.cjs`](poprawki.cjs) | Poprawki po drugiej linii (16 XII): krzyżyk przy krawędzi z poślizgiem zamyka; puste okno dociśnięte albo wyniesione znika. | adres, szer., wys. | 9/9, 16 XII 15:45 |
| [`rama.cjs`](rama.cjs) | Nazwa rodziny w stanie stałym zostaje w oknie, gdy karta wyjedzie do góry; nadal niesie rodzinę. | adres, szer., wys. | 7/7, 16 XII 15:37 |
| [`ramka.cjs`](ramka.cjs) | R8 (16 XII): ramka (rodzina) na Ścianie zmienia rozmiar z każdego boku i rogu, kursor mówi o tym przed naciśnięciem. | adres, folder na zrzuty, szer., wys. | 8/8, 16 XII 15:45 |
| [`reka.cjs`](reka.cjs) | Próba ręki na lokalnej kopii twarzy: okno idzie za ręką, wysunięte zasypia; granica dociśnięta usypia część. | adres, folder na zrzuty, szer., wys., motyw (light/dark) | 29/29, 16 XII 15:46 |
| [`sasiad.cjs`](sasiad.cjs) | R9 na Ścianie: karta położona lekko na dole innej odsuwa ją odrobinę w górę (nie w dół pod siebie); jedno Ctrl+Z cofa oba ruchy; „Sąsiad stoi” zostawia nachodzenie. | adres, szer., wys. | 8/8, 16 XII 15:37 |
| [`sciana.cjs`](sciana.cjs) | Ściana po ręce Opusa Code (16 XII): karta na pływającą Grę nad Ścianą, prawy klik w ramce (rodzinie), słowo przy karcie. | adres, folder na zrzuty, szer., wys. | 17/17, 16 XII 15:46 |
| [`sklad.cjs`](sklad.cjs) | O9: skład karty jego ręką na Ścianie (prawy klik na części karty; lista w Widoku). | adres, szer., wys. | 11/11, 16 XII 15:38 |
| [`skroty.cjs`](skroty.cjs) | Skróty z Blendera i Photoshopa na Ścianie: F, Home, Shift+A, F2, Spacja+lewy; lista w Ustawieniach. | adres, szer., wys. | 8/8, 16 XII 15:38 |
| [`srodkowy.cjs`](srodkowy.cjs) | Środkowy przycisk zaraz po kółku przesuwa mapę (pierwsze przeciągnięcie nie ginie), kursor w trakcie to zaciśnięta dłoń, przy stojącej mapie przesuwa jak dotąd (jego 16 XI: „przycisk skrola powinien przesuwać przestrzeń”; ślepa ręka I: pierwsze przeciągnięcie tuż po zoomie było zjedzone) | adres, szer., wys. | 5/5 na tej gałęzi (main sprzed niej: 3/5), 16 XII 16:38 |
| [`start-nies.cjs`](start-nies.cjs) | R16 na Starcie: kafel Przestrzeni niesiony nad inne okno (ciekły i stały), podpowiedź, skutek, powrót kafla. | adres, szer., wys. | 22/22, 16 XII 15:38 |
| [`start-kafel.cjs`](start-kafel.cjs) | Scena S2 na Starcie w stanie zwartym: duży kafel puszczony przy małym staje obok niego pod ręką i ruszają się najwyżej trzy inne (do 23 XII 12 z 27 w tej samej próbie), puszczony na środek zamienia się polami, Ctrl+Z oddaje układ co do piksela, a po odświeżeniu wszystko stoi. „Wszystkie wielkości z miary” z menu kafla oddaje wielkości, a sąsiadów zostawia. Właściciel, świeży dom (`--od-nowa`). | adres, folder na zrzuty, szer., wys. | 11/11, 24 XII 02:17 |
| [`start-imiona.cjs`](start-imiona.cjs) | Start w stanie zwartym na pięciu oknach (1918×842, 1920×1080, 1366×768, 1280×720, telefon 390×844): każdy kafel ma nazwę, na telefonie dwa jej początek. Do 24 XII na telefonie 15 z 29 było pustych, na laptopie 4. | adres, folder na zrzuty | 5/5, 24 XII |
| [`stroj.cjs`](stroj.cjs) | S10: Ustawienia stoją z prawej, lewa część układu (mapa) na widoku. T2: „suwakami pod siebie”: w Ustawieniach → Wygląd karta „Pod siebie: kolory”; suwak zmienia kolory od razu, strój przeżywa przeładowanie, każdy motyw ma swój, „Wszystko jak w motywie” zdejmuje, plik wczytuje. | adres, szer., wys., plik .png | 16/16, 17 XII 07:29 (na `main` 15/16) |
| [`telefon-gra.cjs`](telefon-gra.cjs) | S12 i M1: na telefonie „Zagraj” gra w oknie Jaskini, a nie w nowej karcie (ślepa ręka K, 16 XII: „gra wypada poza Jaskinię”; jego 13 X: telefon „ma być fundamentalnie i architekturalnie jak najbardziej zdolna osiagnąć większość tego co desktopowa”); gra, która gra tylko w osobnej karcie, ma ↗ przed kliknięciem i zdanie Jaskini po nim; „Na cały ekran” w menu okna daje grze cały ekran telefonu, a guzik i Wstecz wracają do układu; arkusz wybranego projektu pokazuje całą nazwę; „W nowej karcie” z ustawień dalej działa. iPhone 13 i biurko 1366. | adres, folder na zrzuty | 19/19, 17 XII 05:39 (na `main` 8/19) |
| [`telefon-naglowki.cjs`](telefon-naglowki.cjs) | Telefon 390 i 360 px, wszystkie układy okno po oknie: nazwa okna, znaczek projektu i filtr są w nagłówku całe albo ich nie ma, nic nie stoi za brzegiem; projekt jest nazwany w pasku albo w oknie; „Rok w commitach” mieści się z dzisiejszym tygodniem, a Puls z podpisami miesięcy. Do 24 XII: „Commity dzień p…”, „Stan według re…”, „wsz…”, guziki Ściany za brzegiem. | adres, [folder na zrzuty] | 8/8, 24 XII |
| [`goscie-mozaika.cjs`](goscie-mozaika.cjs) | Mozaika dla gości (`/szkice/dla-gosci/`) w ośmiu oknach: całe tytuły także przy wyłączonych animacjach, sześć działek naraz na szerokim ekranie, jeden film naraz, wskazana działka rośnie, gra wstaje na cały ekran z klawiaturą, „wstecz” wraca do działki, link z `#auto` otwiera grę od razu. Po ślepej ręce z tej samej nocy: kafle nie uciekają spod kursora, po „Wyślij znajomym” klawisze dalej ma gra, na telefonie wystaje następny rząd. Adresy gier podstawione pustą stroną. | adres, folder na zrzuty | 20/20, 24 XII |
| [`gosc-z-linku.cjs`](gosc-z-linku.cjs) | Znajomy z linku do gry: ma ją na całym polu, a droga dalej nazywa się „Wejdź głębiej”; u właściciela ten sam link działa jak dotąd; „Wszystkie gry” w lewym górnym rogu prowadzi tylko tam, skąd przyszedł, i tylko w tym domu; na telefonie wraca do mozaiki i ten guzik, i „wstecz”. | adres, folder na zrzuty | 7/7, 24 XII |
| [`obrazy-gier.cjs`](obrazy-gier.cjs) | Kadry i filmy z gier w „Do zagrania”, na karcie projektu i w kaflach Startu: wczytują się, pod myszą rusza się jeden film i po zejściu znika, przy wyłączonych animacjach się nie pobiera, klik w obraz gra, na telefonie ▶ leży na obrazie, a zdanie o grze jest całe. | adres, folder na zrzuty | 9/9, 24 XII |
| [`telefon-uciete.cjs`](telefon-uciete.cjs) | M3 i O7 na telefonie (ślepa ręka L, 17 XII: „teatralne ucięte nazwy i podpowiedź, która zasłania treść”): nazwa układu u góry cała, a znaczek zaznaczonego projektu ustępuje (sam znak, gdy okno na ekranie samo nazywa projekt); okna w dolnym pasku dzielą rząd, długa nazwa bierze drugi wiersz, przy ośmiu oknach rząd się przewija z gasnącym brzegiem; podpowiedź na starcie ma własny pas nad dolnym paskiem (legenda mapy cała) i znika po pierwszym oknie wybranym z paska; arkusz projektu stoi nad nią, „Zagraj” na wierzchu, guziki na palec, wiek cały przy 360 px; nagłówek okna gry mówi całe „Gra”; przewinięty ręką dolny pasek zostaje na miejscu po przerysowaniu, a okno z niego wybrane staje na środku. iPhone 13, 360 px i biurko 1366. | adres, folder na zrzuty | 20/20, 17 XII 07:49 (na `main` 19/20) |
| [`tpanel.cjs`](tpanel.cjs) | T na Ścianie: lewy panel ze składem kart i narzędziami (jego 15 XII 23:28). | adres, szer., wys., plik .png | 8/8, 16 XII 15:44 |
| [`upusc.cjs`](upusc.cjs) | R16: karta ze Ściany puszczona na inne okno robi tam to, co to okno robi z projektem. | adres, folder na zrzuty, szer., wys. | 12/12, 16 XII 15:46 |
| [`klik.mjs`](klik.mjs) | Klik nie ginie, gdy w tej samej chwili przychodzi stan z domu: przycisk wciśnięty przed nim, puszczony po nim; „Zagraj” u góry, zakładka, nazwa okna, „Zagraj” na karcie. Dom odpowiada z opóźnieniem 2,5 s. Drugi argument `kontrola`: to samo wciśnięcie, gdy nic nie przychodzi. | adres domu u siebie; `kontrola` | przed poprawką 1/4, po niej 4/4, kontrola 4/4, 22 XII, `npm run dom` |
| [`wersje.mjs`](wersje.mjs) | Wersje do zagrania (jego 21 XI: „chuj mnie interesuje 50 branchy, jak mam tylko jedną wersję do zagrania”): karta JV Web ma rząd wszystkich wersji, klik gra najnowszą w dużym oknie obok karty, dwa okienka na końcu pigułki stawiają starszą obok, nagłówek okna mówi, która gra, i daje inne; gra zostawiona dla innej wersji czeka taka, jaka była; para przeżywa odświeżenie; „Zagraj” gra najnowszą, a stronę główną projektu stawia obok wybór z nagłówka; kafel w „Do zagrania” gra najnowszą; gdy przychodzi nowa, Jaskinia mówi o tym jednym słowem, a klik stawia ją obok tej, w którą gra. Gry są prawdziwe, spod swoich adresów; przyjście nowej wersji odegrane dokumentem domu bez najnowszej, a potem całym. | adres, folder na zrzuty, szer., wys.; `JAKO=wlasciciel` | gość 11/11 przy 1920×1080 i 1366×768, właściciel domu u siebie 10/10 przy 1745×828, 22 XII, `npm run dom` |
| [`xxl.cjs`](xxl.cjs) | O4 na Ścianie: z bliska karta staje się całą kartą projektu (więcej treści, nie większa karta); dalej da się ją przesunąć, a po oddaleniu wraca zwykła karta. | adres, szer., wys. | 5/5, 24 XII |
| [`zagraj-niesie.cjs`](zagraj-niesie.cjs) | „Do zagrania”: kafel gry przeniesiony ręką na okno „Gra” gra w nim (R16, jego 21 X: „prubowałem przerzucić przedmioty na scene, przeciagając je xDDDD”). Klik w „Zagraj” dalej gra. | adres, szer., wys. | 5/5, 16 XII 15:40 |
| [`zazn.cjs`](zazn.cjs) | Zaznaczony fragment → „Powiedz agentom” (S6, 16 XII). | adres, folder na zrzuty, szer., wys. | 22/22, 16 XII 15:47 |
| [`zoom-reka.cjs`](zoom-reka.cjs) | Druga linia Muse na #260 (16 XII, słowo w domu 14:15): trzy pęknięcia płynnego przybliżania mapy, sprawdzone ręką. 1) dwie władze zoomu: przycisk w trakcie ślizgu, a następna klatka ślizgu ciągnie z powrotem; 2) paski przewijania na końcu ślizgu zmieniają klucz i mapa rysuje się od nowa, punkt pod ręką ucieka; 3) kółko liczące w liniach (Firefox) i małe kroki gładzika połknięte przez zaokrąglenie i chwyt przy 100%. Pęknięcie 2 dziś nie zachodzi: Jaskinia chowa wszystkie paski (jaskinia.css, `* { scrollbar-width: none }`, od 8 XII). | adres, szer., wys. | 8/8, 16 XII 15:40 |

Usunięte `tarcza.cjs` i `klawgry.cjs` (16 XII): sprawdzały tarczę nad grą i klik w pasek okna gry, czyli sposób zastąpiony
przez klawisze pod ręką (`gra-reka.cjs`).

Nie ma tu próby `lod`: sprawdzała przenikanie kart przy zmianie poziomu szczegółu na Ścianie, sposób odrzucony
w #252 (migał), więc dziś daje 3/5 z powodu, który już nie obowiązuje.


## Ręka nad grą: czego sterowana przeglądarka nie widzi

Gra w oknie leży w ramce z innej strony (github.io w Jaskini z workers.dev). Przeglądarka z izolacją stron (Chrome,
Edge, Opera) trzyma taką ramkę w osobnym procesie. Ruch myszy wstrzyknięty przez CDP (Playwright, każde sterowanie
przeglądarką) idzie wtedy prosto do ramki i strona Jaskini nie słyszy, że ręka weszła nad grę: Opus Code zmierzył w Edge
16 XII 0 zdarzeń (list w poczcie, 17:13), ja 17 XII w Chromium z `--site-per-process` też 0. Prawdziwa mysz idzie przez
system okien i przeglądarka mówi o wejściu także stronie nad ramką:

| Plik | Co sprawdza | Argumenty | Wynik |
| --- | --- | --- | --- |
| [`prawdziwa-mysz/gra-oopif.cjs`](prawdziwa-mysz/gra-oopif.cjs) | #270 prawdziwą myszą: ramka gry w osobnym procesie, ruch przez system okien (XTest pod Xvfb), rodzic słyszy wejście ręki (`pointerenter`, `:hover`), gra dostaje klawisze bez klikania. Uruchom: `xvfb-run -a -s "-screen 0 1400x900x24" node proby/reka/prawdziwa-mysz/gra-oopif.cjs <adres>`; potrzebuje `python-xlib`. | adres | 4/4 pod adresem, 17 XII ok. 05:20 |

Więc `gra-reka.cjs` w domyślnym Playwrighcie (ramka gry w tym samym procesie) mierzy to, co zrobi prawdziwa ręka, a z
izolacją stron i ruchem przez CDP dałby fałszywe NIE (Opus Code w Edge: 8 z 14, tak samo na czystym `main`). Takiego NIE
nie naprawia się w twarzy; rozstrzyga prawdziwa mysz albo jego zdanie „W działa bez kliku”.

## Granice

- Chromium (Playwright) na Linuksie, bez jego Windowsa, Edge'a i jego myszy. Gładzik i kółko „w liniach”
  są udawane zdarzeniami `WheelEvent`, nie prawdziwym urządzeniem.
- Próby czytają stan przez `window.__JASK` (uchwyt twarzy dla prób), więc zmiana tego uchwytu je zepsuje.
- Wynik „ostatni” to jedno uruchomienie z datą, nie stała gwarancja: dane domu się zmieniają (inne projekty
  pod ręką), a próba jest dopiero tak dobra, jak jej scenariusz.

## Kiedy ją zburzyć

Gdy twarz dostanie własne próby ręki uruchamiane w CI na prawdziwej przeglądarce (wtedy te pliki tam
przechodzą albo znikają), albo gdy któraś z nich przez tydzień nie będzie pasować do twarzy i nikt jej
nie poprawi: wtedy usunąć ją z wierszem w tej tabeli i powodem w commicie.
