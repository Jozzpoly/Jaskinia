# Okno jako rzecz domu

**Pytanie.** Co najmniej trzeba dołożyć, żeby narzędzie z domu (`gosc/1`) było pełnoprawnym oknem Jaskini, i czy okno dziś wbudowane,
przeniesione tą drogą, traci cokolwiek w ręku właściciela?

**Wynik (17 XII 2026, linia Fable, budował pomocnik Opus).** Działa. „Notatki” i „Rytm” przeniesione tą drogą stoją na liście okien pod
własną nazwą, idą za zaznaczonym projektem, mają menu i dymek rysowane przez skorupę, cofanie Ctrl+Z i motyw Jaskini. Nowa wersja
położona w domu wchodzi do otwartego okna po ok. 1,2 s bez mrugnięcia, a „Wróć do poprzedniej wersji” cofa ją jednym klikiem. Skorupa: 368
linii, dom: ok. 60. Otwarcie 40–48 ms wobec 6–7 ms okna wbudowanego (u siebie, bez sieci).

**Od życzenia do okna (Sonnet bez naszej wiedzy, 17 XII 2026).** „Paleta” na próbne życzenie: 33 sekundy do pierwszej wersji w domu; przy
drugiej prośbie („większe próbki i nazwa koloru po ludzku”) 17 sekund od początku pisania do zmiany widocznej w otwartym oknie. Zaciął się
raz, na kilka minut: grupa `tworz` jest odfiltrowana z listy „Co ma tu być?”, a dom o tym nie ostrzega.

**Granice.** Pętla bez końca w jednym oknie zawiesza wszystkie okna w piaskownicy (jeden proces przeglądarki); skorupa żyje. Brakuje dwóch
czasowników: narzędzi w nagłówku i zaznaczonego tekstu dla „Powiedz agentom”. Dwa sprawdziany granic padają świadomie: klocki „bez sieci”
i CSP gościa, bo krój domu przychodzi spod `/kroje/`. Nie sprawdzone: prawdziwy telefon, żywy adres, przeglądarki inne niż Edge.

**Co tu leży.** `okna/`: dwa przeniesione okna, ich drugie wersje i cztery celowo złe. `poloz.mjs`: agent kładzie okno w domu u siebie.

**Kiedy zburzymy.** Gdy ta droga wejdzie do Jaskini na stałe, zostaną same okna jako przykłady; gdy nie wejdzie do końca stycznia 2027,
całość idzie do kosza.

## Spróbuj u siebie

```
node tools/dom-u-siebie.mjs --port 8961 > proby/okno-rzecz/dom.log
cd proby/okno-rzecz
node poloz.mjs notatki
node poloz.mjs rytm
node poloz.mjs okna/rytm-v2.html --jako rytm
```

Wejście właściciela: `http://127.0.0.1:8961/__dom/wejdz`, potem `/jaskinia/`.
