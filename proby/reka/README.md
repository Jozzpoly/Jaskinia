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

Każda próba **tylko czyta**: przed otwarciem strony odrzuca każde żądanie inne niż GET i HEAD (405), więc
pod adresem domu niczego nie zapisze. Nie pyta o klucz i żadnego nie zna. Wypisuje `TAK`/`NIE` dla każdego
sprawdzenia i na końcu `zdane/wszystkie`.

## Próby

| Plik | Co sprawdza (czyimi słowami) | Ostatni wynik |
| --- | --- | --- |
| [`mapa.cjs`](mapa.cjs) | R14 na mapie działek: kółko przybliża płynnie, ten sam projekt zostaje pod ręką, mapa nie rysuje się od nowa przy przybliżaniu, mniejsze okno przeglądarki rysuje ją od nowa (jego 16 XI: „level of detail działa jakoś nie płynnnie, bardzo skokowo”) | 7/7 na tej gałęzi, 16 XII 15:21 |
| [`kotwica.cjs`](kotwica.cjs) | Ctrl+kółko nad oknem z tekstem (Kataster, karta) trzyma rzecz pod ręką, także od rogu okna (ślepa ręka H, 16 XII) | 6/6 na tej gałęzi, 16 XII 15:21 |
| [`zoom-reka.cjs`](zoom-reka.cjs) | Trzy pęknięcia z drugiej linii Muse na #260: „100%” w trakcie ślizgu wygrywa; paski przewijania po ślizgu nie rysują mapy od nowa (wymuszone w próbie, bo Jaskinia je chowa); kółko liczące w liniach, małe kroki gładzika i szczypanie dodają się, ślizg do 102% nie skacze do 100% | 8/8 na tej gałęzi (main sprzed niej: 3/8), 16 XII 15:20 |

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
