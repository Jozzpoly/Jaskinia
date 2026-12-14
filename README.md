# Jaskinia

Warsztat do tworzenia, uruchamiania i rozwijania gier oraz eksperymentów, budowany przez właściciela razem z agentami AI. W budowie.

- **Ciągłość linii F1 (nie całej Jaskini):** [KONTYNUACJA.json](KONTYNUACJA.json) jest kanonicznym stanem warsztatu sekwencji obrazów; [KONTYNUACJA.md](KONTYNUACJA.md) to generowany widok. Ten pakiet opisuje narzędzie PNG → GIF/wideo, a Jaskinię traktuje jako medium/host. `node tools/kontynuacja.mjs --check` sprawdza spójność checkpointu i pochodzenie dowodów z właściwych gałęzi.

- **Protokół długich runów F1:** [odzyskiwanie i ciągłość](docs/protokol-dlugich-runow-i-odzyskiwania-stanu.md); [pierwotny zakres F1](https://github.com/Jozzpoly/Jaskinia/blob/probe/frame-maker-first-probe/proby/f1-sekwencje-obrazu/README.md); [działający donor GIF Maker](https://github.com/Jozzpoly/Jaskinia/tree/probe/frame-maker-gif-now/public/narzedzia/gif-maker/). Jaskinia pozostaje medium/hostem, nie celem tej linii.
- Kod jest jawny. Dane właściciela (notatki, werdykty, układy, materiały) żyją poza tym repo.
- Na razie:
  - `tools/straznik.mjs`: strażnik granicy publiczne/prywatne, uruchamiany przed każdym commitem i w CI;
  - `tools/drogi.mjs`: sprawdza, czy do każdego dokumentu da się dojść od tej strony i czy każdy odnośnik dokądś prowadzi ([DROGI.md](DROGI.md) to wynik ostatniego sprawdzenia);
  - [`proby/`](proby/README.md): próby, które sprawdzają założenia. Żadna z nich nie jest jeszcze fundamentem;
  - `wrangler.jsonc`, `public/`, `worker/`: szkielet wdrożenia na Cloudflare Workers. Pusty podgląd i `/api/zdrowie`, które mówi, czy ustawienia są na miejscu, bez pokazywania sekretów.
  - `/api/fakty` i lista na stronie: publiczne repo właściciela prosto z API GitHuba, z wiekiem faktów i luką zamiast zera (próba);
  - `/dom/`: dzisiejszy Dom (stara Jaskinia z GitHub Pages) pod adresem Workera, jako most do czasu, aż nowa Jaskinia pokaże własne rzeczy;
  - podgląd każdej gałęzi: Workers Builds z `npx wrangler preview` (Worker Previews), a `main` przez `npx wrangler deploy`.
- Co jest tymczasowe i kiedy do tego wracamy: [TYMCZASOWE.md](TYMCZASOWE.md).
- Kierunek badań nad otwartą ewolucją Jaskini: [mieszkańcy przebudowujący środowisko poznawcze i tworzący zdolności przekraczające obecne możliwości twórców](docs/dawcy/jaskinia-otwarta-ewolucja-madrzejsza-od-tworcow-2026-12-13.md).
- Dawcy, z których budujemy: [stara Jaskinia](docs/dawcy/stara-jaskinia.md), [analiza źródłowa Jaskini i Medium/OpenBot](docs/dawcy/openbot-jaskinia-medium-analiza-zrodlowa-2026-12-13.md), [studium przypadku OpenBot](docs/dawcy/openbot-studium-przypadku-2026-12-13.md).
- Jak zbieramy wiedzę z budowania narzędzi i środowisk: [dziennik tarć i zdolności](docs/uczenie-z-pracy-z-organami.md); publiczny kontrakt okien narzędzi: [kontrakt przyrządu](docs/przyrzad/KONTRAKT.md).
- Szkic rdzenia zapisów, zanim cokolwiek z niego awansuje: [docs/rdzen-zapisow-szkic.md](docs/rdzen-zapisow-szkic.md).
- Umowa kroku 1 (rzeczy, przestrzeń, słowo, cofnięcie): kształty danych, adresy i sprawdziany, pod które buduje się próbę: [docs/krok-1-umowa.md](docs/krok-1-umowa.md).
- Co już stąd żyje pod adresem: [`/studio/`](https://jaskinia.jozzpoly.workers.dev/studio/) (okna Studia R1 i R2 zbudowane z gałęzi starej Jaskini), [`/powroty/`](public/powroty/README.md) (wyprawa agenta z 29 IX, którą da się otworzyć i ruszyć) i [`/dowody-studio-r2/`](public/dowody-studio-r2/README.md) (dziesięć przebiegów CI Studia R2 z 10 XI, których artefakty wygasają 17 XI).
- Testy: `npm test` (Node 18 lub nowszy; jedyna zależność, `wrangler`, służy tylko do wdrożenia).

## Gdzie to jest i co jest obok

Ten warsztat nie stoi sam. Żeby nie trzeba było tego za każdym razem odtwarzać, adresy są tutaj,
a nie w czyjejś pamięci.

| Rzecz | Adres | Czym jest |
| --- | --- | --- |
| ten warsztat, na żywo | [jaskinia.jozzpoly.workers.dev](https://jaskinia.jozzpoly.workers.dev) | to repo wdrożone na Workera; każda gałąź ma własny podgląd |
| stara Jaskinia | [repo](https://github.com/Jozzpoly/Jozz-Cave-Workbench) · [na żywo](https://jozzpoly.github.io/Jozz-Cave-Workbench/) | dzisiejszy Dom właściciela: okna, układy, materiały, Kataster. Dawca, z którego tu budujemy |
| Medium | [repo](https://github.com/Jozzpoly/Shared-Work-Medium-Lab) | badania nad tym, co ciała agentów realnie osiągają i jak to udowadniać; wyniki negatywne, których nie ma nigdzie indziej |
| Feniks Studio | [repo](https://github.com/Jozzpoly/Feniks-Studio) | narzędzie do tworzenia miejsc i tworzywa; wstrzymane do czasu rozstrzygnięcia, gdzie ma rosnąć |

Prywatny kontekst właściciela (jego słowa, decyzje, rundy agentów) żyje poza wszystkimi tymi repozytoriami i dostęp do niego daje on sam.

Licencja: na razie brak, więc obowiązują domyślne prawa autorskie.
