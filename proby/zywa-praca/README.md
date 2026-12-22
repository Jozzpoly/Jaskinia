# Żywa praca: czy narzędzia, które się nie znają, pracują razem

**Pytanie.** Jozz do Astry, 19 XII: narzędzia mają „emergentnie współpracować (…) nie musimy projektować każdego
narzedzia z myslą o kazdym innym narzedziu”, a zdolności Jaskini mają się dziedziczyć „przez sam fakt architektury”.
Do mnie, 22 XII: „siegnij sedna”. Czy da się to osiągnąć jednym odwróceniem: praca (stan i kroki) mieszka w Jaskini,
a narzędzie tylko ją pokazuje i zmienia?

**Jak to stoi.** Serce: `public/praca-zywa.mjs`. Strona narzędzia: `worker/klocki-praca.mjs` (dom dokłada ją do kodu,
który mówi `jk.praca(`). Strona Jaskini: `twarz/jaskinia/52f-zywa-praca.js`. Umowa dla autora: góra `/umowa-okna`
(`worker/umowa-praca.mjs`). Dwa okna, które niczego nie wiedzą o innych narzędziach: „Pod ręką” i „Kroki”
(`public/narzedzia/`).

## Sprawdzian umowy (22 XII 2026)

Dwóch świeżych agentów dostało samą umowę (jeden ekran tekstu), bez dostępu do repozytorium i bez przeglądarki:

| okno | kto | czas od `date` do `date` | wierszy | własnego cofania, zapisu, panelu |
|---|---|---|---|---|
| `okna/niebo.html` | Sonnet | 72 s | 110 | 0 |
| `okna/paleta.html` | Haiku | 74 s | 157 | 0 |

Oba ruszyły za pierwszym razem. Potem ręka połączyła barwę z „Palety” z górami w „Niebie”: góry idą za barwą, a jedno
Ctrl+Z cofa oba. W kodzie żadnego z nich nie ma o tym słowa. Po próbie dopisałem do „Nieba” tylko nazwy grup z polskimi
znakami, bo umowa mówiła o nich dopiero od tej chwili.

To świadkowie, nie produkty: jest na czym sprawdzić łączenie. Nie rozwijamy ich dla nich samych.

## Jak powtórzyć

```
node tools/dom-u-siebie.mjs --port 8815 --od-nowa --bez-sieci > dom.log        # w tle
node proby/zywa-praca/reka.mjs http://127.0.0.1:8815 dom.log <folder na zrzuty>
```

`reka.mjs` kładzie okna drogą agenta (`poloz.mjs`) i prowadzi prawdziwą mysz w Edge albo Chrome: 21 scen, od linku, który
stawia pulpit, przez cofanie po odświeżeniu, podmianę wersji w otwartym oknie i listę prac, do dwóch kart naraz.
`reka-dom.mjs` (te same trzy argumenty) to druga połowa: praca leży w domu, agent zmienia ją swoim kluczem, krok staje w otwartym
oknie, a świeża przeglądarka otwiera tę samą pracę: 11 scen.
Logika bez przeglądarki: `node --test worker/praca-zywa.test.mjs worker/praca-zywa-okna.test.mjs worker/praca-zywa-dom.test.mjs`;
`PRACA_LOSOWYCH=20000` przed pierwszym i trzecim z nich przedłuża losowe sesje.

## Co ręka znalazła, a testy nie

- Po kliknięciu prosto z ramki w ramkę przeglądarka dalej wskazuje na pierwszą jako tę z klawiaturą. Ctrl+Z przepadał,
  a nowa wersja narzędzia czekała bez końca. Narzędzie mówi teraz samo „ręka jest u mnie”.
- Klawiatura potrafi zmienić ramkę w środku pociągnięcia. Jeden gest stawał się dwoma krokami.
- Na świeżej przeglądarce link z pulpitem ginął pod zapisanym układem, który dom przysyłał sekundę później.

## Czego jeszcze nie ma

- Kroki leżą tylko w przeglądarce, w której powstały: drugie urządzenie dostaje sam stan pracy, bez historii.
- Do domu idzie za każdym razem cały stan, najwyżej 64 KB. Większa praca zostaje w przeglądarce i okno to mówi.
- Połączenie przenosi wartość bez działań na niej (nie ma „o połowę ciemniej”). Zerwana druga strona zostawia ostatnią wartość.
- Obrazy, dźwięki i siatki nie mają w stanie dobrego miejsca: stan to zwykły JSON.
