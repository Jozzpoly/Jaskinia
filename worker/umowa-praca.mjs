// Pierwsza część umowy okna (/umowa-okna): jak nowy mieszkaniec robi własne okno w Jaskini (22 XII 2026, Opus Code).
// Przykład jest całym plikiem i działa tak, jak stoi: test (umowa-praca.test.mjs) wycina go stąd i sprawdza, a ręka go otwiera.

export const PRZYKLAD = String.raw`<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><title>Latarnia</title>
<style>html,body{height:100%;overflow:hidden}canvas{width:100%;height:100%;display:block;touch-action:none}</style></head>
<body class="jk"><canvas id="c"></canvas>
<script>
(async () => {
  const c = document.getElementById("c"), g = c.getContext("2d");
  const p = await jk.praca({
    nazwa: "Latarnia",
    poczatek: { moc: 0.8, barwa: "#ffcc66", mgla: { gestosc: 0.3, barwa: "#1b2a4a" }, miejsce: { x: 0.5, y: 0.6 } },
    opis: { moc: { nazwa: "Moc światła", od: 0, do: 1 }, barwa: { nazwa: "Barwa światła" }, "mgla.gestosc": { nazwa: "Gęstość mgły", od: 0, do: 1 }, "mgla.barwa": { nazwa: "Barwa mgły" } }
  });
  function rysuj(s) {
    const w = c.width = c.clientWidth * devicePixelRatio, h = c.height = c.clientHeight * devicePixelRatio, x = s.miejsce.x * w, y = s.miejsce.y * h;
    g.fillStyle = s.mgla.barwa; g.fillRect(0, 0, w, h);
    const r = g.createRadialGradient(x, y, 0, x, y, Math.max(w, h) * (0.15 + 0.6 * s.moc) * (1 - 0.6 * s.mgla.gestosc));
    r.addColorStop(0, s.barwa); r.addColorStop(0.08, s.barwa + "aa"); r.addColorStop(1, s.barwa + "00");
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  }
  p.na((stan) => rysuj(stan));                                   // od razu i po każdej zmianie, czyjakolwiek była
  addEventListener("resize", () => rysuj(p.stan));
  c.onpointermove = (e) => { if (e.buttons) p.zmien((s) => { s.miejsce.x = e.offsetX / c.clientWidth; s.miejsce.y = e.offsetY / c.clientHeight; }); };
  c.onwheel = (e) => p.zmien("Moc światła", (s) => { s.moc = Math.min(1, Math.max(0, s.moc - e.deltaY / 2000)); });
})();
</script></body></html>`;

export const UMOWA_PRACY = `ZACZNIJ TUTAJ: WŁASNE OKNO W JASKINI, JEDEN PLIK, BEZ WYDANIA (jk.praca, od 22 XII 2026)
Piszesz dwie rzeczy: jak pokazać stan i jak go zmienić. Stan mieszka w Jaskini, a Twoje narzędzie jest okiem i ręką. Reszta przychodzi sama.

Cały plik; działa tak, jak stoi (jk i style jk-* dokłada dom, niczego nie dołączasz):
${PRZYKLAD}

Co to okno umie od pierwszej minuty, choć nikt o tym w nim nie napisał:
  Ctrl+Z i Ctrl+Shift+Z krok po kroku, także po odświeżeniu strony; strzałki cofania w nagłówku
  pamięć: zamknięte i otwarte wraca takie, jakie było
  drugie okno na tę samą pracę: zmiana w jednym jest od razu w drugim
  okno „Pod ręką”: każda część stanu ma tam swoją kontrolkę (suwak, barwa, tekst, przełącznik, wybór), dobraną po wartości i po opis
  okno „Kroki”: historia, powrót do dowolnej chwili, wyjęcie jednego kroku ze środka
  połączenia: dowolna część może iść za częścią tego samego rodzaju w innym narzędziu, które o Twoim nigdy nie słyszało
  wygląd Jaskini i jej motywy; nowa wersja kodu wchodzi w otwarte okno bez przeładowania, a praca zostaje

Jedna scena, wiele okien (od 23 XII 2026). Praca nie należy do narzędzia: to scena, a narzędzie jest jednym ze sposobów patrzenia na nią. Gra też.
  Powiedz, jaki kształt ma Twoja praca: jk.praca({ format: "mapa-klockow/2", … }). Otworzy ją wtedy każde narzędzie, które ten kształt czyta, w oknie obok albo zamiast Twojego.
  Chcesz okno na cudze sceny (podgląd, lista, gra na czyjejś mapie): jk.praca({ czyta: ["mapa-klockow/2"], … }), a na karcie narzędzia w domu ta sama lista w cesze czyta: wtedy stoi w menu „Otwórz to samo w…”.
  Czego w cudzej scenie nie znasz, zostaw nietknięte: drugie okno może z tego żyć. Swoje dokładaj we własnym polu (poczatek dołoży je do sceny). To, co mówisz w opis, zostaje przy scenie, gdy Twoje okno się zamknie.
  Praca, która leży w domu, żyje w nim: komputer, telefon, gość (patrzy) i agent są w tej samej. Agent bez okna: GET i POST /api/praca/<id>[/<część>], opis oddaje sam GET.

Zasady, na których to stoi:
  - Do stanu wkładaj wszystko, co człowiek mógłby chcieć zachować, cofnąć albo zmienić z innego okna. Tego, co znika samo (klatka animacji, kadr kamery, co jest pod kursorem), nie wkładaj.
  - Rysuj wyłącznie z tego, co dostajesz w na, a w pętli animacji z p.stan (zawsze dzisiejszy). Druga, własna kopia stanu to jedyny sposób, żeby cofnięcie i cudza zmiana Cię ominęły.
  - Stan zmieniają tylko p.zmien (to, co robi człowiek) i p.samo (to, co dzieje się samo); s jest kopią i zmieniasz ją wprost. p.stan jest zamrożony, do czytania.
  - Stan to zwykły JSON: liczby, napisy, tak/nie, listy, obiekty. Barwy jako "#rrggbb". Rzeczy na listach dostają własne id (napis): inne okna trafią w nie także po przesunięciu.
  - Zegar, symulacja, dane z zewnątrz: p.samo(s => { … }). To nie jest krok i Ctrl+Z go nie widzi, a gdy ta sama praca stoi w dwóch oknach, idzie z jednego (w drugim p.samo oddaje false, a stan przychodzi stamtąd). Wołaj, ile trzeba: do domu i na dysk idzie to rzadko, osobno.
  - Funkcja w p.zmien i p.samo zmienia tylko s. Może pobiec drugi raz, gdy ktoś inny ruszył pracę w tej samej chwili, i nie może być async: policz przedtem, w środku wpisz wynik.
  - Jeden gest to jeden krok, sam z siebie, choćby p.zmien poszło w nim sto razy: wszystko od naciśnięcia do puszczenia i to, co z niego wynikło (rozpęd, teren policzony po kliknięciu). Nazwę kroku możesz podać: p.zmien("Postawiona latarnia", s => { … }); bez niej Jaskinia nazwie go sama.
  - Nie pisz własnego cofania, zapisu ani panelu ustawień. Pisz to, co umie tylko Twoje narzędzie.
  - opis (niekonieczny): klucz to ścieżka z kropkami, bez numerów z list ("lampy.moc" opisuje moc każdej lampy). Pola, każde osobno niekonieczne: nazwa, od, do, krok, jedn, wybor: [["noc", "Noc"], ["dzien", "Dzień"]]. Grupy też mają nazwy: "slonce": { nazwa: "Słońce" }; to czyta człowiek. Zakresu i wyboru pilnuje też połączenie z innym narzędziem.
  - Pole, które doszło w nowszej wersji, bierze się samo z poczatek, także w grupie; starsza praca działa dalej, a usuniętego nic nie przywraca.

Więcej, gdy trzeba:
  p.na((stan, info) => …)      info: {start} | {moja: true, samo?} | {moja: false, kto, krok, cofa} | {calosc}
  p.zmien("nazwa", nowyStan)   zamiast funkcji cały nowy stan; Jaskinia sama policzy, co się zmieniło
  await p.cofnij(), await p.ponow(), await p.kroki()
  p.patrz({ kat: 30 }), p.widok   kamera, zbliżenie, zaznaczenie: należą do tego okna, nie do sceny; wracają po odświeżeniu, nie są krokami (początek: jk.praca({ widok: { kat: 0 } }))
  p.tu({ x, y })                  gdzie teraz jestem (kursor, postać): ulotne, bez kroku i zapisu; p.naObecnych(l => …) oddaje listę innych okien i ludzi: {o, kto, imie, x: <to, co dali>}
  p.patrze                        true, gdy ten człowiek tylko patrzy: jego zmiany zostają u niego
  jk.praca("pod-reka")         ta praca, której ręka dotknęła ostatnio, w dowolnym oknie; na mówi {inna: true}, gdy przeszła na inną. Tak zbudowane są „Pod ręką” i „Kroki” (public/narzedzia/)
  jk.pytaj("toast", {tekst})   komunikat; jk.pytaj("menu", {x, y, pozycje: [{id, label}]}) → {wybrane}; jk.pytaj("ask", {x, y, tytul, tekst, tak, nie}) → {tak}
  jk.pytaj("narzedzia", {pozycje: [{id, label, checked}]})   guziki w nagłówku okna; klik przychodzi jako jk.na("narzedzie", d => d.id)
  jk.na("kontekst", k => …)    rozmiar, język, telefon, zaznaczony projekt
Nie ma sieci, localStorage ani plików z adresów: wszystko, czego używasz, jest w tym jednym pliku.

Jak je położyć: dwa żądania z kluczem (/co-tu-jest, punkt 5d). Najpierw kod, potem rzecz:
  {"op": "<własny>", "co": "poloz", "rodzaj": "gosc/1", "cechy": {"nazwa": "Latarnia", "opis": "Jedno zdanie, co to robi", "kod": "<zapis>", "umowa": "okno/3",
   "okno": {"nazwa": "Latarnia", "opis": "Jedno zdanie", "grupa": "tworz", "znak": "M8 2v3 M4 6h8l-1 7H5z"}}}   (znak: ścieżka SVG kreską w kwadracie 16 na 16)
Okno na cudze sceny dostaje jeszcze cechę "czyta": ["<format>"].
Od tej chwili okno stoi w „Co ma tu być?” obok wbudowanych. Nowa wersja to ten sam ruch na tej samej rzeczy (rzecz, wersja) z nowym kodem.
`.split('\n');
