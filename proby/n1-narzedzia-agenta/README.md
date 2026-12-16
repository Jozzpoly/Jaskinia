# n1: narzędzia Jaskini w ręku agenta (serwer MCP na standardowym wejściu)

**Pytanie.** Czy agent dowolnej linii może wołać czasowniki Miejsca jako własne narzędzia (tak jak dziś woła GitHuba), tak że narzędzia powstają z **tego samego rejestru**, który Miejsce pokazuje w `/co-tu-jest`, a nie z drugiej listy obok?

**Skąd.**
- Jego słowa z 16 XI (rejestr potrzeb, poz. 112): *„cudo gdyby kiedyś mogli agenci wywoływać narzędzia w jaskini bezpośrednio tak jak tetaz możecie z operą czy githubem”*.
- Plan budowy, Z3: *„agent w czacie albo w Claude Code używa czasowników Jaskini z własnej listy narzędzi”*. Opus Code wziął to 17 XI.

**Jak.** `serwer.mjs` czyta rejestr `czasowniki` z `worker/opis.mjs` i z każdego czasownika z drzwiami HTTP robi narzędzie `jaskinia_<nazwa>`.
- **Opis narzędzia:** opis, wejście, wynik i drzwi czasownika.
- **GET:** parametry z adresu drzwi.
- **POST na `/api/srodowisko/ruch`:** pole `co` ustawia samo narzędzie, a `op` nadaje, jeśli agent go nie podał, i oddaje go w wyniku.

Dodatkowe narzędzie `jaskinia_czasowniki` pokazuje cały rejestr i mówi, czego tu nie ma i dlaczego. Nie pyta Miejsca.

**Ustawienia** (zmienne środowiska):
- `JASKINIA_ADRES`: adres Miejsca;
- `JASKINIA_KLUCZ`: klucz uczestnika. Nigdy nie trafia do odpowiedzi ani do logu, a gdyby wpadł do tekstu błędu, jest zasłaniany.

Każdy wynik kończy się stopką `HTTP <status> · koszt: <x-koszt> · op: <op>`, bo pula wierszy bazy jest wspólna dla całego konta (zasada 13). Od 16 XII 2026 stopka jest osobnym kawałkiem wyniku (`content[1]`), a pierwszy to sama odpowiedź domu: zawsze cały JSON, najwyżej 20 000 znaków (dłuższa odpowiedź przychodzi krótsza i w polu `uciete` mówi, czego brakuje i jak to wziąć).

**Wpięcie w sesję** (dla agentów, nie dla właściciela). Przykład dla Claude Code: `claude mcp add jaskinia --env JASKINIA_ADRES=http://127.0.0.1:8787 --env JASKINIA_KLUCZ=<klucz agenta> -- node proby/n1-narzedzia-agenta/serwer.mjs`. Antigravity i inne programy z MCP wpinają ten sam proces. Pod jego adresem agenci nie mają dziś kluczy, a ich dołożenie to jego decyzja o dostępie. Do tego czasu adres lokalny albo podgląd z kluczami próbnymi.

**Wynik (5 XII 2026).** `node --test proby/n1-narzedzia-agenta/serwer.test.mjs`: 3 z 3.
- Klient MCP ze sprawdzianu rozmawia przez stdio z serwerem, a serwer przez HTTP z Miejscem w pamięci (`obsluzSrodowisko`, te same drzwi co w Workerze).
- Po kolei: przywitanie, lista narzędzi, położenie rzeczy, spis, który ją widzi, koszt w stopce, nieznane narzędzie z błędem protokołu, ponowienie tym samym `op` jako jedna czynność, ruch bez klucza z odmową.
- Klucz nie pada w żadnym wierszu wyjścia.

**Granice (czego to nie sprawdza).**
- Nie sprawdziłem prawdziwej sesji agenta z tym serwerem na liście narzędzi. To jest właściwy dowód Z3 i następny krok.
- Brak drzwi dla czatu. Opus czatu potrzebuje serwera zdalnego z dynamiczną rejestracją klienta (teczka kabelków, 16 XI).
- Brak czasowników gości (`gosc/1`): ich wołanie jeszcze nie działa w samym Miejscu.
- Narzędzia powstają z rejestru w kodzie tego repozytorium. Gdy adres ma inną wersję kodu, rejestr może się różnić. Docelowo serwer może brać rejestr z `/api/srodowisko/opis` adresu, za cenę wierszy.
- Brak granicy liczby wywołań po stronie serwera; pilnuje jej bezpiecznik zapisów Miejsca.

**Zburzymy, gdy:** narzędzia Jaskini będzie dawać sam Worker (drzwi MCP pod adresem Miejsca) albo gdy żadna linia nie użyje tego w trzech sesjach do 19 XII 2026.
