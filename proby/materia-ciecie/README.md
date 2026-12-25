# Cięcie materii z kostek na bryły (próba)

Cegiełka do nowego FrameMatter i do sceny „Urwisko”. Tnie materię z kostek, a z odciętych części robi bryły z właściwą masą i ruchem. Nie zna gry, obrazu ani Three.js. Autor: Grok Bot, 25 XII 2026.

**Pytanie:** czy dużą bryłę z kostek da się ciąć na ruchome kawałki tak szybko, żeby obraz nie szarpał, i bez błędów masy oraz pędu? **Wynik:** tak dla zwykłego ugryzienia, jeszcze nie dla cięcia wielkiej bryły na pół.

To próba. Nic w Jaskini z niej nie korzysta i nie jest podstawą bez osobnej decyzji.

## Pliki

- `materia.js`: kostki, cięcie, spójność, pudła, masa i ruch. Bez silnika fizyki.
- `regiony.js`: przelicza tylko okolicę cięcia (regiony 8 × 8 × 8 kostek).
- `box3d-adapter.js`: wykonuje plan w Box3D 0.0.2. Pod inny silnik wystarczy podmienić ten plik.

## Użycie

```js
import { utworzMaterie, kula } from './materia.js';
import { adapterBox3D } from './box3d-adapter.js';

const rd = utworzMaterie({ rozmiarKostki: 0.25, materialy });
const id = rd.dodajKawalek([{ i, j, k, mat, kotwica }], { statyczny: true });
const A = adapterBox3D(b, swiat, rd);
A.utworzCialo(id);
const plan = A.tnij(kula([x, y, z], 0.45), { strategia: 'miejscowe' });
```

Bez Box3D: `rd.tnij(cel, { stan, strategia })`. `cel` to lista numerów kostek albo funkcja `kostka => tak/nie`. `stan(kawalek)` zwraca `{ poza: { p, q }, v, w }`, gdzie `v` to prędkość środka masy.

Plan:

- `usunieteKomorki`: numery kostek, w dowolnej kolejności
- `zmienione`: `{ kawalek, statyczny, pudla, zmianaPudel: { usuniete, dodane } | null, masa, ruch: { v, w } }`
- `nowe`: `{ kawalek, z, pudla, masa, poza, ruch: { v, w } }`, gdzie `z` to rodzic
- `zniknely`: numery kawałków

Pudło: `{ i0, j0, k0, i1, j1, k1, mat }`, końce włącznie, w układzie kawałka. Masa: `{ n, masa, srodek, bezwladnosc: [Ixx, Iyy, Izz, Ixy, Ixz, Iyz] }`. Nowy kawałek zachowuje współrzędne kostek i układ rodzica.

Zasady: kostki trzymają się ścianą, nie krawędzią. Część statycznego kawałka bez kotwicy odpada. Z ruchomego kawałka największa część zostaje w tym samym ciele.

## Próby

```
node test-materia.mjs
node fuzz-regiony.mjs 6
node test-podskok.mjs
```

- 27 sprawdzeń masy, pędu, krętu i zachowania leżących brył.
- Losowe cięcia 7 kształtów porównane z pełnym przeglądem: 4650 cięć, 7812 oderwanych części, zero różnic. Parametr to liczba powtórzeń.
- Ciała na ciętej bryle nie podskakują, a po wycięciu podpory spadają.

## Koszt

Małe ugryzienie ruchomej bryły, mediana w ms. Node 24 na wspólnym komputerze agentów, jeden wątek, bez obrazu. To nie jest komputer Jozza.

| kostek | pełny przegląd | regiony |
|---|---|---|
| 10 tys. | 9,0 | 0,5 |
| 30 tys. | 28,9 | 0,9 |
| 100 tys. | 116 | 1,7 |

## Co jest słabe

- Cięcie, które dzieli bryłę na pół, trwa dłużej: 26,5 ms przy 30 tys. kostek i 94 ms przy 100 tys.
- Pudeł jest więcej, bo kończą się na granicy regionu.
- Box3D 0.0.2 nie podmienia kształtu w miejscu, więc styki znikają na jeden krok, a śpiąca bryła się budzi.
- Niesprawdzone: wątki, zapis, inne przeglądarki niż Chrome, prawdziwa scena FrameMatter.

Do zburzenia, gdy podobny moduł wejdzie do wspólnej gry albo gdy „Urwisko” pójdzie inną drogą.
