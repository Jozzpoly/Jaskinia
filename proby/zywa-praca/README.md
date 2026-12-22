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

Trzech świeżych agentów dostało samą umowę (jeden ekran tekstu), bez dostępu do repozytorium i bez przeglądarki:

| okno | kto | czas od `date` do `date` | wierszy | własnego cofania, zapisu, panelu |
|---|---|---|---|---|
| `okna/niebo.html` | Sonnet | 72 s | 110 | 0 |
| `okna/paleta.html` | Haiku | 74 s | 157 | 0 |
| `okna/gaj.html` | Sonnet | 144 s | 308 | 0 |

Wszystkie ruszyły za pierwszym razem. „Gaj” jest światem z własnym zegarem: powstał po ataku drugiej linii, żeby było na czym
sprawdzić to, co atak zepsuł, i sam z umowy odróżnił `p.zmien` (ręka) od `p.samo` (czas, wzrost, rozsiew). Potem ręka połączyła barwę z „Palety” z górami w „Niebie”: góry idą za barwą, a jedno
Ctrl+Z cofa oba. Godzina z „Gaju” prowadzi słońce w „Niebie”. W kodzie żadnego z nich nie ma o tym słowa. Po próbie dopisałem do „Nieba” tylko nazwy grup z polskimi
znakami, bo umowa mówiła o nich dopiero od tej chwili.

To świadkowie, nie produkty: jest na czym sprawdzić łączenie. Nie rozwijamy ich dla nich samych.

Osobna próba: świeży mieszkaniec (Sonnet) dostał tylko adres domu i klucz, a właściciel napisał pod otwartą „Paletą”, czego chce.
Za pierwszym razem zrobił dobrą paletę w 51 sekund, ale przez `kopiuj`, i nikt jej nie zobaczył. Ta droga jest naturalna, więc teraz
działa: kopia pracy mówi sama, z czego powstała, a przy słowie z pracą stoi wskazówka, jak na nie odpowiedzieć.

## Atak drugiej linii (22 XII 2026)

Osobny agent miał za zadanie zepsuć pierwszą wersję: 25 testów i prawdziwa mysz, 19 z nich padło. Serce i zgodność okien się obroniły.
Zawiodło jedno: ręka i maszyna (zegar, wartość idąca za inną) dzieliły ten sam stos kroków. Ctrl+Z trafiał w tyknięcie, powrót do
dawnej chwili w „Krokach” kasował wszystko po niej, a jedno pociągnięcie rozpadało się na wiele kroków.

| co się psuło | jak jest teraz |
|---|---|
| maszyna robiła kroki | jej zmiany leżą pod krokami, nikt ich nie widzi ani nie cofa, a ręka wygrywa z nią w każdym miejscu |
| dwa okna albo dwie karty puszczały zegar dwa razy szybciej | prawo ruszania pracy bez ręki ma jedno okno naraz, między kartami przez Web Locks |
| dwie karty nadpisywały sobie pracę | przed zapisem karta sprawdza, czy tamta coś zapisała, i kładzie swoje na jej wersji |
| połączenie nie było krokiem i wpychało 5000 w zakres od 0 do 1 | łączenie i rozłączanie się cofa, a zakres, krok i wybór z `opis` obowiązują |
| usunięte pole wracało po odświeżeniu, nowe w grupie nie dochodziło | praca pamięta, co jej już zaproponowano |

Zmierzył też, że jeden ruch myszy przy 10 000 rzeczy w stanie kosztuje narzędzie ok. 60 ms, bo każda zmiana kopiowała i porównywała
całość. Teraz kopię dostaje tylko to, czego funkcja dotknęła (`szkic` w sercu): ok. 5 ms (`node proby/zywa-praca/szybkosc.mjs`, Node).

Wszystkie jego przypadki są teraz testami: `worker/praca-zywa-atak.test.mjs`, a drugiego ataku w `praca-zywa-atak2.test.mjs`. Jednego nie zmieniliśmy, tylko zapisaliśmy w umowie:
funkcja w `p.zmien` może pobiec drugi raz.

Drugi atak, godzinę później, wziął na cel połowę domową i nowe reguły: 23 testy na prawdziwym domu z wirtualnym czasem, 18 padło, a jego
werdykt brzmiał „pracy w domu nie wydawać”. Wspólna przyczyna: strona nie odróżniała tego, co zrobiły ręce, od tego, co ruszyło się samo.

| co się psuło | jak jest teraz |
|---|---|
| agent myślał kilka minut, a klocki postawione w tym czasie znikały pod jego krokiem | podpowiedź prosi o wersję, z której wziął stan; bez niej strona szuka wstecz, dopóki trafia bliżej; gdy krok coś zabiera, dymek mówi ile |
| „wróć do dawnych barw” od agenta przepadało bez słowa | to, co agent nazwał, jest najstarszą wersją, jaka się liczy, więc powrót jest zmianą, a nie dawną kopią |
| komputer i telefon z jednym żywym światem pisały do domu całą noc (360 razy na godzinę), a drzew było dwa razy za dużo | dom słyszy tylko ręce; co ruszyło się samo, idzie przy okazji, a ustępuje, gdy przychodzi nowsza wersja z drugiego urządzenia |
| dwie karty scalały wszystko, co nowe, w jeden krok, a cofnięcie w jednej z nich przepadało | karta powtarza na zapisie tamtej swoje kroki po kolei, także cofnięte |
| rzecz przestawiona z dwóch stron stawała dwa razy | przestawienie to jedna rzecz: wchodzi całe albo wcale |
| klik w guzik nagłówka okna nie był ruchem ręki | jest |

Losowe światy (dwa urządzenia, czasem dwie karty, zegar, dwóch agentów, prawdziwy dom) pilnują tego dalej: test `ZB-L`.

## Jak powtórzyć

```
node tools/dom-u-siebie.mjs --port 8815 --od-nowa --bez-sieci > dom.log        # w tle
node proby/zywa-praca/reka.mjs http://127.0.0.1:8815 dom.log <folder na zrzuty>
```

`reka.mjs` kładzie okna drogą agenta (`poloz.mjs`) i prowadzi prawdziwą mysz w Edge albo Chrome: od linku, który
stawia pulpit, przez cofanie po odświeżeniu, podmianę wersji w otwartym oknie i listę prac, do dwóch kart naraz.
`reka-dom.mjs` (te same trzy argumenty) to druga połowa: praca leży w domu, agent zmienia ją swoim kluczem, krok staje w otwartym
oknie, a świeża przeglądarka otwiera tę samą pracę.
`reka-swiat.mjs` (tak samo) to świat, który żyje sam: sadzenie i cofanie przy chodzącym zegarze, dwa okna, dwie karty, czas jednego
świata prowadzący słońce w drugim narzędziu.
Logika bez przeglądarki: `node --test worker/praca-zywa*.test.mjs`; `PRACA_LOSOWYCH=20000` przedłuża losowe sesje, a
`PRACA_SWIATOW=600` puszcza więcej losowych światów, a `PRACA_PACZKA=<plik>` testy okien na wstawce wyjętej ze złożonej paczki Workera (narzędzie dostaje napis z funkcji, a pakowacz je zmienia).

## Co ręka znalazła, a testy nie

- Po kliknięciu prosto z ramki w ramkę przeglądarka dalej wskazuje na pierwszą jako tę z klawiaturą. Ctrl+Z przepadał,
  a nowa wersja narzędzia czekała bez końca. Narzędzie mówi teraz samo „ręka jest u mnie”.
- Klawiatura potrafi zmienić ramkę w środku pociągnięcia. Jeden gest stawał się dwoma krokami.
- Na świeżej przeglądarce link z pulpitem ginął pod zapisanym układem, który dom przysyłał sekundę później.
- Lista, która przerysowuje się przy każdym tyknięciu, gubi kliknięcia: człowiek trzyma guzik około 90 ms, a pod palcem stał już inny
  element. Próba klikała krócej i tego nie widziała, więc teraz trzyma tyle, co ręka.
- Link z pulpitem zostawał w pasku adresu i odświeżenie nakładało go na to, co ktoś zdążył z tym pulpitem zrobić.

## Czego jeszcze nie ma

- Kroki leżą tylko w przeglądarce, w której powstały: drugie urządzenie dostaje sam stan pracy, bez historii.
- Do domu idzie za każdym razem cały stan, najwyżej 64 KB. Większa praca zostaje w przeglądarce i okno to mówi.
- Połączenie przenosi wartość bez działań na niej (nie ma „o połowę ciemniej”). Zerwana druga strona zostawia ostatnią wartość.
- Obrazy, dźwięki i siatki nie mają w stanie dobrego miejsca: stan to zwykły JSON.
