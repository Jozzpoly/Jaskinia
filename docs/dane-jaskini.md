# Dane Jaskini: skąd jest każde pole i ile kosztuje policzyć je w domu

Paczka A1 tygodnia Fable, Opus Code, 10 XII 2026. Miara to `sto-procent.md` Z3 i O8 we wspólnej pamięci. Z3: co da się zmierzyć, odświeża się samo. O8: statystyki bez ręki agenta.

**Po co ten dokument.** Twarz pod `/jaskinia/` czyta jeden dokument z domu, `GET /api/srodowisko/jaskinia`. Do 10 XII dom składał go z dwóch źródeł:
- ze swoich liczb, czyli commitów liczonych z GitHuba;
- z lustra pliku `library.json` starej Jaskini (`OBSERWATOR_BIBLIOTEKA`), który jej automat przelicza mniej więcej co 3 godziny.

Fable poprosił, żeby każde pole liczył dom, a plik przestał być potrzebny. Tu jest lista pole po polu: co dziś skąd przychodzi, jak dom może to policzyć sam i ile to kosztuje w darmowym planie.

## Jak powtórzyć pomiar

```
node tools/pola-jaskini.mjs
```

Narzędzie czyta żywy dokument jednym żądaniem: ok. 130 wierszy bazy na zimno, 0 na ciepło. Drukuje `estate.zrodla.pola`, które dom liczy przy każdym składaniu dokumentu (`worker/jaskinia-dane.mjs`, `pochodzeniePol`). Lista pochodzi więc z samego dokumentu, a nie z tego opisu. Twarz pokazuje ją w „O danych” w pasku u góry.

## Świeżość bez widza (od 10 XII)

Pod jego adresem dom nie zasypia i sam zagląda do GitHuba (`worker/rzut.mjs`, `worker/miejsce-do.mjs`, `_rytmZywy`):
- **co 2 minuty rzut oka:** jedno zapytanie GraphQL o chwilę ostatniego pushu każdego publicznego repozytorium, ok. 1 punkt limitu GitHuba. Gdy nic nie wypchnięto, dom zapisuje chwilę potwierdzenia (`estate.zrodla.sprawdzone`), a pasek mówi „sprawdzone przed chwilą”;
- **po pushu pełne obejście:** commity, gałęzie, PR-y, CI i języki. Przychodzi najwyżej co 5 minut (seria pushów to jedno obejście), a raz jeszcze 5 minut po zmianie, bo CI kończy się zwykle chwilę po pushu;
- **co 30 minut pełne obejście także bez pushu:** PR otwarty z istniejącej gałęzi i koniec CI nie są pushem.

**Próg:** nowy commit jest w domu najpóźniej po ok. 5 minutach, a w ciszy stan jest potwierdzony co 2 minuty. Otwarta twarz dostaje to dzwonkiem bez przeładowania (kanał `/api/srodowisko/zywe`, wiadomość `{t:'jaskinia', odcisk, sprawdzone}`). Dzwonek idzie do każdego połączenia, także gościa: dokument jest otwarty dla wszystkich. Niesie tylko odcisk treści i chwilę potwierdzenia, nigdy numeru aktu. Odcisk liczy się bez numeru aktu, więc ruch w zamkniętym obszarze go nie zmienia.

**Rachunek budżetu.** Pula jest wspólna dla całego konta: 5 mln wierszy czytanych i 100 tys. zapisanych na dobę, a każdy `setAlarm` to jeden zapisany wiersz. Pomiar pełnego obejścia pod jego adresem 10 XII o 03:15 UTC: 2 224 czytane i 22 zapisane (`/api/srodowisko/opis`, `obserwator.ostatnia_proba.wiersze`).

| co | ile razy na dobę | czytane | zapisane |
| --- | --- | --- | --- |
| rzut oka (obudzenie ok. 80 + meta) | 720 | ok. 61 tys. (1,2%) | ok. 2 200 (2,2%): budzik, chwila potwierdzenia, suma doby |
| pełne obejście co 30 minut | 48 | ok. 107 tys. (2,1%) | ok. 1 100 (1,1%) |
| pełne obejście po pushu, zwykły dzień (ok. 30) | 30 | ok. 67 tys. (1,3%) | ok. 700 (0,7%) |
| **razem, zwykły dzień** | | **ok. 4,6%** | **ok. 4%** |
| najgorszy dzień: push co 5 minut przez całą dobę | +288 | +640 tys. (12,8%) | +6 600 (6,6%) |

Bezpiecznik: gdy to Miejsce przeczyta w dobie ponad 400 tys. wierszy, rytm zwalnia (rzut co 5 minut, pełne obejście po pushu najwyżej co 15 minut). Udział automatu w dobowym limicie zapisów Miejsca (60% z 25 000) działa jak dotąd. Podglądy gałęzi chodzą po staremu: co 30 minut i zasypiają po dobie ciszy (`OBSERWATOR_RZUT_MIN` jest tylko w ustawieniach jego adresu).

Poz. 201 rejestru potrzeb mówi, że Jaskinia może stać tygodniami nieużywana i nie wolno wtedy zwijać płatnych usług. To spełnione: darmowy plan nic nie kosztuje, a w ciszy dom pisze tylko chwilę potwierdzenia, bez nowych wersji rzeczy.

## Pod jego adresem (pomiar)

Wdrożone 10 XII o 04:03:42 UTC (scalenie #192). Pierwsze żądanie dokumentu po wdrożeniu kosztowało 175 wierszy czytanych i 3 zapisane: punkt wersji maszyny czasu i złożenie na zimno. Następne na ciepło kosztują 0.

`tools/pola-jaskini.mjs` pod adresem tuż po wdrożeniu:
- 4 pola repo w całości z domu: wiek, ciepło, feniks, życie;
- 12 pól częściowo z domu: 11 pól commitów w 28 z 29 repozytoriów (29. jest puste) oraz liczby PR tam, gdzie dom zna je świeżej niż plik;
- 39 pól z pliku;
- 6 z 20 części całości z domu, wliczając feniks całości od poprawki po wdrożeniu.

**Koszt doby, pomiar.** Polecenie (jedno żądanie, ok. 385 wierszy czytanych, więc nie w pętli):

```
curl -s https://jaskinia.jozzpoly.workers.dev/api/srodowisko/opis | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).budzet))"
```

`budzet.czytane` i `budzet.zapisane` to suma doby tego Miejsca od 00:00 UTC.

| chwila (UTC, 10 XII) | czytane | zapisane | co było w oknie |
| --- | --- | --- | --- |
| 04:23 | 29 639 | 1 214 | od północy: wdrożenie #192, scena z pushem, pierwsze obejścia |
| 05:27 | 41 270 (+11 631) | 1 467 (+253) | wdrożenie #193 i jego push, ręka Muse 04:42–04:52 z otwartą twarzą, dwa obejścia z zegara, moje odczyty |

To nie jest jeszcze godzina ciszy: okno ma wdrożenie, push i otwartą twarz. Godzinę ciszy mierzę następnym odczytem przed kolejnym wdrożeniem. Na dziś: +11 631 czytanych na godzinę daje ok. 279 tys. na dobę (5,6% puli konta), a +253 zapisanych ok. 6 tys. (6%). To więcej niż rachunek wyżej (4,6% i 4%), bo rachunek liczy samą ciszę i pushe, bez wdrożeń i otwartych stron.

## Pola rekordu repozytorium

Stan pod jego adresem 10 XII (przed tą paczką).
- **Dom** znaczy: dom liczy sam z GitHuba.
- **Plik** znaczy: lustro pliku starej.

W kolumnie „jak dom to policzy” stoi źródło na GitHubie i to, czy dom już je pyta.

| pole | dziś | jak dom to policzy | koszt (GitHub, podżądania na obejście) |
| --- | --- | --- | --- |
| `commits`, `merges`, `first_ts`, `last_ts`, `active_days`, `days`, `hours`, `weekdays`, `authors`, `coauthors`, `max_day` | dom (28 z 29; 29. jest puste) | `worker/commity.mjs`: GraphQL, wszystkie gałęzie i tagi, każdy commit raz | już w obejściu |
| `prs` (liczby) | **dom od 10 XII (grupa 1)**, gdy GraphQL potwierdził repozytorium w ostatnich 6 godzinach. Wcześniej tylko wtedy, gdy rzecz była świeższa niż plik, więc w 26 repozytoriach lista mówiła „plik” przy tych samych liczbach | GraphQL `pullRequests` (`graf.mjs`) | już w obejściu |
| `prs.open_list`, `prs.first` | **dom od 10 XII (grupa 2)**, przy potwierdzeniu GraphQL z ostatnich 6 godzin. Reguły starej (jej `tools/build.py`): 12 ostatnio zmienianych otwartych PR `{n, t, draft, head, upd, body}`, opis obcięty do 420 znaków po zdjęciu spacji z brzegów; `first` to najwcześniejsze utworzenie PR. Do 10 XII przy Jaskini stało „0 otwartych” z domu obok 7 otwartych PR z pliku sprzed 8 godzin | podsumowanie GraphQL: lista bez opisów (`otwarteLista`, `pierwszyPr`); opisy osobnym zapytaniem tylko dla PR nowych i zmienionych (`upd`), po 15 w zapytaniu, najwyżej 3 zapytania na obejście (`worker/pr-lista.mjs`) | lista: 0 podżądań; opisy: pierwsze wypełnienie (ok. 70 PR) 2 obejścia, potem zwykle 0–1 zapytanie |
| `name`, `url`, `private`, `desc`, `created`, `pushed`, `default` | **dom od 10 XII (grupa 1)**: lista API przy każdym pełnym obejściu. Rzecz z obejścia bez API (sam plik) zostaje plikiem. Pod adresem 10 XII 05:28 UTC nazwa, adres, opis i data założenia zgadzały się z plikiem we wszystkich 29 repozytoriach; push był świeższy w 2 | REST `users/…/repos`, już pytane | 0 |
| `empty`, `head_sha` | **dom od 10 XII (grupa 1)**, gdy GraphQL potwierdził repozytorium w ostatnich 6 godzinach. Głowa ma 7 znaków, jak w całym domu (plik: 40; twarz jej nie pokazuje). Puste repozytorium nie ma gałęzi domyślnej: API podaje „main”, a dom pisze null, jak stara | GraphQL `defaultBranchRef`, już pytane | 0 |
| `langs` | **dom od 10 XII (grupa 1)**: GraphQL `first: 6` (do 10 XII: 4). Udziały do dwóch miejsc po przecinku, plik ma trzy: trzecie miejsce zmieniało się przy prawie każdym pushu i robiło wersję rzeczy (uwaga Fable, 7 XII). Twarz pokazuje same nazwy | GraphQL `languages`, już pytane | 0 |
| `ci` (`def`) | **dom od 10 XII (grupa 1)**: `ci.def` = `{c, t, name, url, sha}`. Reguła domu (druga linia Fable 7 XII, G1): najgorszy z najnowszych przebiegów każdego przepływu na najnowszym z 6 ostatnich commitów domyślnej, który ma przebieg. Reguła pliku: najnowszy przebieg na domyślnej w ostatnich 100 przebiegach repozytorium. Pod adresem 10 XII 05:28 UTC: w 6 repozytoriach plik mówi „brak w ostatnich 100”, a dom zna przebieg na commicie domyślnej (przebiegi z gałęzi, które weszły potem do domyślnej); w 1 plik złapał przebieg w toku, który dom zna już skończony | `graf.mjs`, od 10 XII z adresem przebiegu (`workflowRun.url`) | już w obejściu |
| `ci.runs`, `ci.any` | plik | REST `actions/runs?per_page=1`: liczba przebiegów i ostatni na dowolnej gałęzi | 1 podżądanie na repo, tylko po pushu do niego |
| `issues` | **dom od 10 XII (grupa 2)**: otwarte zgłoszenia `{n, t}` od najnowszego, jak w starej (bez PR; do 100) | podsumowanie GraphQL `issues(states: OPEN, first: 100)` | 0 |
| `api`, `api_gaps`, `api_fetched` | **dom od 10 XII (grupa 1)**: przy potwierdzeniu GraphQL z ostatnich 6 godzin `api` prawda, luk brak, chwila potwierdzenia (meta `obserwator:graf`) | chwile potwierdzeń obserwatora | 0 |
| `age`, `heat`, `feniks`, `life` | **dom od 10 XII** (ta paczka): te same reguły co stara (`build.py`, `findings.py` `life_of`), od chwili danych, składanie co najmniej co godzinę. Wcześniej plik, liczone od chwili pliku, więc karta mówiła „5 min temu” obok „stygnące” | z `last_ts` domu i chwili danych, przy składaniu | 0 |
| `branches` | plik (dom ma `galaz/1`: commit, kiedy, temat, przed/za, PR) | GraphQL jak dziś. Dochodzą: autor czubka (`author.name`), pusty czubek (`additions` i `deletions` 0), punkt rozejścia (REST `compare`, `merge_base_commit`), aliasy (ten sam commit), przedrostek i rdzeń z nazwy | rozejście: 1 podżądanie na gałąź z nowym czubkiem; pierwsze przeliczenie 575 gałęzi rozłożone na ok. 12 kół |
| `alias_groups`, `stems`, `mix` | plik | liczone z `branches` (reguły `collect_git.py` i `findings.py` starej) | 0 |
| `readme`, `docs`, `state`, `pkg`, `stack` | plik | treść plików z gałęzi domyślnej: GraphQL `object(expression: "HEAD:…")` (README, dokumenty wejścia, notatka stanu, `package.json`), czas ostatniej zmiany dokumentu (`history(path:)`), reguły wyboru i odczytu ze starej (`collect_git.py`) | 1–2 zapytania na repo, tylko gdy przesunęła się głowa domyślnej |
| `tree` | plik | REST `git/trees/<głowa>?recursive=1`: pliki, rozmiary, przepływy, licencja | 1 podżądanie na repo, tylko gdy przesunęła się głowa domyślnej |
| `findings`, `score` | plik | reguły `findings.py` starej (239 wierszy) przeniesione do JS, liczone przy składaniu | 0 (procesor) |
| `pages`, `zagraj` | plik | `has_pages` z REST (już pytane) i sprawdzenie strony gry z domu (status i tytuł) | 11 podżądań, raz na kilka godzin |
| `wersje` | **dom od 11 XII (próba N5, `worker/wersje.mjs`)**: rzeczy `wersja/1` przy swoim repozytorium, od najnowszej (`{id, nazwa, adres, commit, stan, kiedy?, powod?, sprawdzona?, galaz?, widziana?, pozycja}`); pole jest tylko w repozytoriach, które mają wersję. Źródło: rzecz `zrodlo-wersji/1` (dziś jedna, JV Web: plik-wskaźnik `preview/owner-jaskinia-okno.json` i adresy `by-sha/<commit>/`). Przebieg co 6 godzin w osobnym obudzeniu alarmu (`WERSJE=tak` w `wrangler.jsonc`), a na żywym domu także 5 minut po pushu w projekcie, który ma źródło; wersja, której strona się jeszcze buduje (`nieznany` z powodem), jest pytana co 10 minut przez 2 godziny; zapis tylko przy zmianie, najwyżej 20 ruchów i 600 wierszy na przebieg; HEAD każdej wersji najwyżej raz na dobę; nazwy i chwile wydań z publicznej historii wskaźnika (z kluczem obserwatora, a bez niego GitHub adresom Cloudflare zwykle odmawia i zostaje krótki commit). Adres, stan i commit mówi dom: gdy przy wersji był kto inny, dokument bierze ostatnią treść domu z historii rzeczy, a od mieszkańca tylko nazwę | GET wskaźnika, do 12 HEAD, 1 REST (historia), tylko przy nowej wersji albo raz na dobę | Node (`node tools/koszt.mjs 636`, 22 XII): pierwszy przebieg 9 wersji 73 zapytania piszące (64 wiersze tabel), przebieg bez zmian 5 zapytań, w tym 1 zapis (wiersz meta `wersje:stan`, bramka), dokładka do dokumentu 11 zapytań i przegląd rodzaju `wersja/1` (dziś 9 rzeczy) raz na złożenie dokumentu, 29 zapytań, gdy przy każdej z dziewięciu ktoś był. Wiersze Cloudflare (`x-koszt`) niezmierzone |
| `short`, `family`, `identity`, `stated`, `tab`, `wejscie`, `lessons_in`, `lessons_out` | plik (dom ma lustra w `repo/1` i `wiedza/1`) | to nie pomiary, tylko dane autora. Ich źródłem ma zostać dom: rzeczy, które właściciel i agenci zmieniają w Jaskini; obserwator przestaje je nadpisywać z pliku | 0 |

## Części całości

| część | dziś | jak dom to policzy |
| --- | --- | --- |
| `estate.totals.commits`, `active_days`, `busiest_day`, `estate_days`, commity i ostatnia praca rodzin | dom (przeliczone z pól repo, gdy dom liczy commity) | już |
| `prs`, `prs_open`, `prs_merged` | **od 10 XII (grupa 1)** liczone przy każdym składaniu z liczb PR repozytoriów, tą samą regułą co stara (suma `total`, `open`, `merged`; sprawdzone na jej pliku: 925, 101, 511). Wcześniej z pliku, więc Statystyki mówiły inną liczbę niż karty. Lista pochodzenia mówi „dom”, gdy liczby wszystkich repozytoriów są z domu | już |
| `feniks` | dom od 10 XII (część 1) | już |
| pozostałe sumy (`branches`, `ci_runs`, `pages`) | plik | z pól repo przy składaniu, gdy pola repo będą z domu |
| `estate.account` | plik | GraphQL `user { createdAt }`, raz na dobę |
| `estate.coverage`, `estate.gh_collected_ts` | plik | lista repozytoriów obserwatora i chwila jego obejścia |
| `estate.changes` | plik (zmiany od poprzedniego pliku) | z historii domu: co się zmieniło od chwili X. Lepiej od ostatniej wizyty niż od poprzedniego pliku; to decyzja o wyglądzie, do Fable |
| `families`, `prolog`, `laws`, `dna`, `lessons`, `methods`, `cases`, `ledger`, `open`, `estate_stated` | plik (dom ma lustra: `rodzina/1` i 68 wpisów `wiedza/1`) | dane autora: źródłem staje się dom, obserwator przestaje nadpisywać je z pliku |

## Czego nie da się policzyć na darmowym planie

Nic z tej listy nie jest zablokowane. Ograniczenia, które trzeba szanować:
- **50 podżądań na jedno wywołanie.** Rzeczy, które idą per repo albo per gałąź, liczą się tylko po zmianie i rozkładają na kolejne koła; tak już liczy commity `commity.mjs`.
- **Wspólna pula wierszy konta** (rachunek wyżej).
- Pełne obejście czyta dziś ok. 2 200 wierszy, głównie przez porównywanie wszystkich rzeczy `galaz/1` i `repo/1`. To największa dźwignia na koszt i jest do zrobienia osobno.

**Kolejność.**
1. Przełączyć składanie na pola, które dom już zna. **Zrobione 10 XII (grupa 1):** lista API, głowa, pustość, języki, CI gałęzi domyślnej, liczby PR, odpowiedź GitHuba (`polaZGitHuba` w `worker/jaskinia-dane.mjs`).
2. Dołożyć zapytania tylko po zmianie: treść plików, drzewo, CI, PR.
3. Przenieść reguły `findings.py`.
4. Dane autora: źródłem staje się dom.
5. Zdjąć `OBSERWATOR_BIBLIOTEKA`.

Żadne pole nie wypada po cichu: dopóki pole jest z pliku, „O danych” mówi to z wiekiem pliku.

## Gdzie dom trzyma to, co liczy

Pola, które zmieniają się z każdym ruchem na GitHubie, a nie są faktem o repozytorium samym w sobie, nie idą do rzeczy `repo/1`: każda zmiana robiłaby nową wersję rzeczy (ok. 20 zapisanych wierszy) z historią, której nikt nie czyta. Leżą w pamięci pochodnej domu (meta z przedrostkiem `pochodne:`), która nie idzie do wywozu Miejsca, bo da się ją odtworzyć z GitHuba:
- `pochodne:commity:v2:<repo>` i `pochodne:commity:znak`: commity, dni, godziny, autorzy (`worker/commity.mjs`);
- `pochodne:jaskinia:pr` i `pochodne:jaskinia:pr:znak`: otwarte PR z opisami, pierwszy PR, otwarte zgłoszenia (`worker/pr-lista.mjs`). Jeden wiersz, zapisywany tylko przy zmianie treści.

Znak każdej z nich wchodzi do znaku składania dokumentu: zmiana listy PR składa dokument od nowa, a twarz słyszy to dzwonkiem.

**Uwaga audytu tygodnia (księga pokrycia Fable, nurt N6, rejestr 257):** on chce mniej GitHuba, a więcej obrazu wersji („Jaskinia nie potrzebuje 100% informacji z repo”). Pola przenoszę do domu wtedy, gdy twarz je pokazuje i plik starej robi z nich nieprawdę (jak lista PR obok liczb z domu), a nie po to, żeby przenieść wszystko.
