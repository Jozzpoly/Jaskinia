# Jaskinia

Dom właściciela dla ludzi i agentów: tu leżą jego projekty, gry i narzędzia, tu je otwiera w oknach, gra w nie i buduje, a agenci
pracują przy tym razem z nim. Żywy adres: [jaskinia.jozzpoly.workers.dev/jaskinia/](https://jaskinia.jozzpoly.workers.dev/jaskinia/).
Czytać może każdy, bez logowania; zmieniać tylko z kluczem albo jako propozycję.

Zasady pracy agentów: [AGENTS.md](AGENTS.md). Co jest tymczasowe: [TYMCZASOWE.md](TYMCZASOWE.md).

## Zobacz ją u siebie

```
npm run dom
```

Node 24, nic nie trzeba instalować. Staje cała Jaskinia: ten sam Worker, ten sam dom i te same strony, baza z granicami bazy
Cloudflare, projekty z publicznego spisu i narzędzia z `public/narzedzia/`. Pierwszy start zasiewa pusty dom i trwa kilka sekund
(na świeżym klonie do kilkunastu), każdy następny około sekundy. Wejście jako właściciel: `http://127.0.0.1:8931/__dom/wejdz`;
klucz agenta tylko do tego domu wypisuje start. Flagi idą po `--`: `npm run dom -- --port 8960` (drugi dom obok, gdy port jest
zajęty), `--od-nowa` (pusty dom), `--bez-sieci` (nie pyta żywego adresu o spis projektów, bierze ostatni zapamiętany).

Zapisany plik narzędzia po chwili stoi w domu jako jego nowa wersja, tą samą drogą co po wydaniu; stan każdego narzędzia
(`weszla`, `stoi`, `zatrzymana`…) mówi `/api/srodowisko/opis?czesci=wydania`. Zmiana w `twarz/` buduje twarz od nowa, a zmiana
kodu w `worker/` wymaga uruchomienia od nowa. Dane leżą w `.dom/`. Czego ten dom nie oddaje: kosztu w wierszach (`x-koszt` stoi
na zerze), usypiania domu, maszyny czasu i limitów konta. Próby ręki w przeglądarce ([proby/reka/](proby/README.md)) biorą
adres domu, także ten.

Psuj tu, nie pod żywym adresem: baza jest wspólna dla całego konta i ma dobową pulę wierszy (AGENTS.md, pkt 13).

## Co jest w środku (stan na 17 XII 2026)

| Część | Gdzie | Co robi |
| --- | --- | --- |
| Twarz | `twarz/` (źródła), zbudowana do `public/jaskinia/` poleceniem `node tools/twarz-zbuduj.mjs` | okna starej Jaskini na nowym domu: Przegląd (mapa działek, Kataster, karta projektu), Granie (gry w oknie), Statystyki, Projekt, Ściana, Start (Przestrzeń), Tworzenie (narzędzia i wspólne prace), Rozmowa z czatem pod każdym oknem |
| Dom (Miejsce) | `worker/`: wejście `index.mjs`, obiekt `miejsce-do.mjs`, jądro `miejsce.mjs`, ruchy `srodowisko.mjs`, kształty i zdolności `ziarna.mjs` | jedna pamięć z historią (Durable Object z SQLite): rzeczy z rodzajem, ruchy z podpisem, obszary z prawami, propozycje, słowa, maszyna czasu (cały dom do dowolnej chwili z 30 dni) |
| Narzędzia w oknach | `public/narzedzia/` i spis `wydania.json`; umowa: `/umowa-okna` i `public/gospodarz-okna.mjs` | jeden plik HTML w piaskownicy bez sieci, praca pamiętana w przeglądarce; plik poprawiony i scalony sam wchodzi do domu jako nowa wersja |
| Żywa praca (22 XII) | `public/praca-zywa.mjs`, `worker/klocki-praca.mjs`, `twarz/jaskinia/52f-zywa-praca.js` i `52g-zywa-w-domu.js`; próba: [`proby/zywa-praca/`](proby/zywa-praca/README.md) | stan i kroki narzędzia, które mówi `jk.praca`, trzyma Jaskinia: cofanie, historia, drugie okno, panel części i połączenia między narzędziami przychodzą same, a wersja agenta wchodzi w otwarte okno jako krok z podpisem |
| Wejście dla agentów | `/llms.txt`, `/co-tu-jest`, `/api/srodowisko/opis`, wtyczka `/mcp` | dom opisuje sam siebie z danych; klucz agenta przez zgodę właściciela |
| Fakty o repozytoriach | `worker/obserwator.mjs` | obserwator przynosi je sam z API GitHuba (gdy odmawia: z pliku faktów starej Jaskini), co kilka minut; po dobie bez gości zasypia |
| Próby i przyrządy | [`proby/`](proby/README.md), `tools/` | próby założeń (żadna nie jest fundamentem), ręka w przeglądarce, strażnik granicy publiczne/prywatne, liczniki kosztu |

## Jak zmiana trafia do niego

1. Własna gałąź, zgłoszenie, CI (`node --test`, strażnik, `tools/drogi.mjs`), scalenie do `main`; Workers Builds wdraża `main`
   sam (`npx wrangler deploy`), zwykle w dwie minuty. Każda gałąź ma też podgląd (`npx wrangler preview`), ale pierwsze wejście
   na świeży podgląd zasiewa nowy dom i kosztuje kilka procent dobowej puli zapisów konta.
2. Twarz: zmieniasz `twarz/`, budujesz i commitujesz razem ze zbudowanymi plikami (sprawdzian pilnuje, że się zgadzają).
3. Narzędzie: zmieniasz plik w `public/narzedzia/`. Po wdrożeniu dom kładzie nową wersję sam; stan mówi
   `/api/srodowisko/opis?czesci=wydania`. W jego wpisie w `wydania.json` dopisz `co` (jedno zdanie dla ludzi) i `kto`: wersja
   wejdzie i bez nich, ale słowo w domu powie wtedy mniej, a `kto` zostanie z poprzedniego wpisu i podpisze poprzedniego autora.
   Gdy właściciel nową wersję cofnie, linia czeka, aż wpis powie `cofniete`.
   Narzędzie, którego w domu jeszcze nie ma, dostaje wpis z `nowe` zamiast `rzecz` i `od`, a dom zakłada je raz sam.
4. Słowo albo praca w domu: z kluczem przez drzwi opisane w `/co-tu-jest`; bez klucza odpowiedzią pod jego słowem przez
   prywatną pamięć właściciela (dostęp daje on).

Kto scala sam, a kiedy pyta się właściciela: jego słowa w [AGENTS.md](AGENTS.md).

## Gdzie prawda, a gdzie historia

- Co dom dziś umie, a czego nie: `/co-tu-jest`, punkt 8. Ten tekst powstaje z danych w chwili pytania.
- Umowa narzędzia w oknie: `/umowa-okna` (wszystkie wiadomości okna); granica zaufania ramki i przekazanie pliku: [docs/przyrzad/KONTRAKT.md](docs/przyrzad/KONTRAKT.md).
- Historia decyzji, nie plan budowy: [umowa kroku 1](docs/krok-1-umowa.md), [szkic rdzenia zapisów](docs/rdzen-zapisow-szkic.md),
  [skąd twarz bierze dane](docs/dane-jaskini.md) (migawka z 10 XII), [dawcy](docs/dawcy/README.md).
- Pod adresem stoją jeszcze strony z historii: [`/studio/`](https://jaskinia.jozzpoly.workers.dev/studio/) (okna Studia R1 i R2),
  [`/powroty/`](public/powroty/README.md) (wyprawa agenta z 29 IX) i [`/dowody-studio-r2/`](public/dowody-studio-r2/README.md)
  (przebiegi CI Studia R2 z 10 XI), a `/dom/` podaje starą Jaskinię z GitHub Pages.
- Czy do każdego dokumentu da się dojść stąd: [DROGI.md](DROGI.md) (pisze go `npm run drogi`, pilnuje CI).

## Co jest obok

| Rzecz | Adres | Czym jest |
| --- | --- | --- |
| stara Jaskinia | [repo](https://github.com/Jozzpoly/Jozz-Cave-Workbench) · [na żywo](https://jozzpoly.github.io/Jozz-Cave-Workbench/) | pierwsza Jaskinia: okna, układy, materiały, Kataster. Dawca, z którego ta rośnie, i źródło pliku faktów, gdy API GitHuba odmawia |
| Medium | [repo](https://github.com/Jozzpoly/Shared-Work-Medium-Lab) | badania nad tym, co ciała agentów realnie osiągają i jak to udowadniać; wyniki negatywne, których nie ma nigdzie indziej |
| Feniks Studio | [repo](https://github.com/Jozzpoly/Feniks-Studio) | narzędzie do tworzenia miejsc i tworzywa; wstrzymane do czasu rozstrzygnięcia, gdzie ma rosnąć |

Prywatny kontekst właściciela (jego słowa, decyzje, rundy agentów) żyje poza tymi repozytoriami, a dostęp do niego daje on sam.

Licencja: na razie brak, więc obowiązują domyślne prawa autorskie.
