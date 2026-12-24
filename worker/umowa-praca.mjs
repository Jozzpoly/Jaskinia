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
Piszesz, jak pokazać stan i jak go zmienić. Stan mieszka w Jaskini, Twoje narzędzie jest okiem i ręką, a reszta przychodzi sama.

Cały plik, gotowy do użycia (jk i style jk-* dokłada dom):
${PRZYKLAD}

Co to okno umie od razu:
  Ctrl+Z i Ctrl+Shift+Z krok po kroku, także po odświeżeniu; strzałki w nagłówku
  pamięć: zamknięte wraca takie, jakie było
  „Suwaki”: kontrolka każdej części stanu (suwak, barwa, tekst, przełącznik, wybór), wg wartości i opis
  „Kroki”: historia, powrót do dowolnej chwili, wyjęcie kroku ze środka
  połączenia: część może iść za częścią tego samego rodzaju w innym narzędziu
  wygląd i motywy Jaskini; nowa wersja kodu wchodzi w otwarte okno, a praca zostaje

Jedna scena, wiele okien. Praca to scena, a narzędzie, także gra, jest jednym z okien na nią.
  Nazwij kształt pracy: jk.praca({ format: "mapa-klockow/2", … }). Otworzy ją każde narzędzie, które ten kształt czyta.
  Okno na cudze sceny: jk.praca({ czyta: ["mapa-klockow/2"], … }) i ta sama lista w cesze czyta na karcie; stoi wtedy w „Otwórz to samo w…”.
  Czego w cudzej scenie nie znasz, nie ruszaj: żyje z tego inne okno. Swoje dokładaj we własnym polu (poczatek dołoży je samo). To, co mówisz w opis, zostaje przy scenie.
  Praca w domu jest jedna dla komputera, telefonu, gościa (patrzy) i agenta. Bez okna: GET i POST /api/praca/<id>[/<część>]; jak, mówi sam GET.

Zasady:
  - Do stanu wkładaj wszystko, co człowiek mógłby chcieć zachować, cofnąć albo zmienić z innego okna. Tego, co znika samo (klatka animacji, kursor), nie wkładaj.
  - Gdy coś jest bieżące lub wybrane (barwa, pędzel, warstwa, rzecz z listy), trzymaj w stanie też samą wartość, np. kolor: "#rrggbb", nie tylko id: za id inne narzędzie nie pójdzie.
  - Rysuj z tego, co dostajesz w na, a w pętli animacji z p.stan (zawsze dzisiejszy). Własną kopię stanu omija cofnięcie i cudza zmiana.
  - Stan zmieniają tylko p.zmien (co robi człowiek) i p.samo (co dzieje się samo); s zmieniasz wprost, a p.stan jest do czytania.
  - Stan to zwykły JSON. Barwy jako "#rrggbb". Rzeczy na listach dostają własne id (napis): inne okna trafią w nie także po przesunięciu.
  - Zegar, symulacja, dane z zewnątrz: p.samo(s => { … }). To nie krok. Gdy scenę widzi kilka okien, liczy jedno, a w pozostałych p.samo oddaje false.
  - Funkcja w p.zmien i p.samo zmienia tylko s, nie jest async i może pobiec dwa razy: policz przedtem, wpisz wynik.
  - Gest (od naciśnięcia do puszczenia, z tym, co z niego wynikło, np. rozpędem) to jeden krok, choćby p.zmien poszło sto razy. Możesz go nazwać: p.zmien("Postawiona latarnia", s => { … }).
  - Cofania, zapisu i panelu ustawień nie pisz: już są.
  - opis (niekonieczny): klucz to ścieżka z kropkami, bez numerów z list ("lampy.moc" opisuje moc każdej lampy), a pola to nazwa (także grupy), od, do, krok, jedn, poza (true: wolno więcej, niż sięga suwak), domyslna (prawy klik przywraca), ukryj, wybor: [["noc", "Noc"]], polecenie (true: np. cel postaci z listy; kolejne to 1 krok).
  - Pole, które doszło w nowszej wersji, bierze się samo z poczatek; usuniętego nic nie przywraca.

Więcej:
  p.na((stan, info) => …)      info: {start} | {moja: true, samo?} | {moja: false, kto, krok, cofa} | {calosc}
  p.zmien("nazwa", nowyStan)   zamiast funkcji cały nowy stan
  await p.cofnij(), await p.ponow(), await p.kroki()
  p.patrz({ kat: 30 }), p.widok   kamera i zaznaczenie: należą do okna, nie do sceny, i wracają (początek: widok: { kat: 0 })
  p.drugieOkno({ kat: 90 }, "Z boku")   po kliknięciu: obok staje drugie okno na tę samą scenę, z tym widokiem
  p.tu({ x, y })                  gdzie teraz jestem (kursor, postać): bez kroku i zapisu; p.naObecnych(l => …) daje innych: {o, kto, imie, x: <to, co dali>}
  p.patrze                        true, gdy ten człowiek tylko patrzy: jego zmiany zostają u niego
  p.teraz(), p.odKiedy("lampy/:l3")   wspólna chwila (ms) i od kiedy część jest taka: świat liczony z nich jest u każdego ten sam i żyje bez widzów
  jk.praca("pod-reka")         praca, której ręka dotknęła ostatnio, w dowolnym oknie; na mówi {inna: true}, gdy przeszła na inną
  jk.pytaj("toast", {tekst})   komunikat; jk.pytaj("menu", {x, y, pozycje: [{id, label}]}) → {wybrane}; jk.pytaj("ask", {x, y, tytul, tekst, tak, nie}) → {tak}
  jk.pytaj("narzedzia", {pozycje: [{id, label, checked}]})   guziki w nagłówku okna; klik przychodzi jako jk.na("narzedzie", d => d.id)
  jk.na("kontekst", k => …)    rozmiar, język, telefon, zaznaczony projekt
Sieci i localStorage nie ma. Biblioteki 3D i fizykę podaje dom.

GRA, KTÓRA JUŻ JEST: JEDNA LINIJKA (jk.podepnij, od 24 XII 2026)
Gra zostaje tam, gdzie stoi, i trzyma swoje liczby po swojemu. Mostu nie pisz: suwaki Jaskini, kroki, Ctrl+Z, pamięć, link, drugie okno i ręka agenta przychodzą same, a poza Jaskinią nic się w niej nie zmienia.
  <script src="https://jaskinia.jozzpoly.workers.dev/jaskinia/jk.js"></script>     w jej stronie, przed skryptami gry (gra w jednym pliku, która leży w domu, tej linijki nie potrzebuje)
  window.jk?.podepnij()                      gra ma na stronie suwaki, przełączniki, barwy albo listy: wchodzą wszystkie, z nazwami i zakresami; jk.podepnij('#panel'): tylko te z jednego miejsca
  window.jk?.podepnij(() => postac, {        gra ma liczby w kodzie: podaj funkcję, która oddaje ich obiekt (może go jeszcze nie być, a po „od nowa” może być nowy)
    nazwa: "Postać", format: "postac/1",
    opis: { jumpSpeed: { nazwa: "Skok", od: 0, do: 40, jedn: "m/s" }, "cialo.masa": { nazwa: "Masa", od: 1, do: 2000, jedn: "kg" } }
  })
  Niekonieczne: poZmianie: (pola) => …  gdy po zmianie trzeba coś zbudować od nowa; sygnaly: () => ({ "prędkość m/s": v })  liczby na żywo; odNowa: () => …  porównywane okna ruszają razem.
  Bez opisu wchodzą wszystkie proste pola obiektu, a te, które gra zmienia sama, po chwili schodzą. Pole strony z data-jk-pomin zostaje w grze.
  Obietnica oddaje pracę, tę samą co jk.praca (p.tu, p.naObecnych, p.drugieOkno…), a poza Jaskinią null.

Jak je położyć: dwa żądania z kluczem (/co-tu-jest, punkt 5d). Najpierw kod, potem rzecz:
  {"op": "<własny>", "co": "poloz", "rodzaj": "gosc/1", "cechy": {"nazwa": "Latarnia", "opis": "Jedno zdanie, co to robi", "kod": "<zapis>", "umowa": "okno/3",
   "okno": {"nazwa": "Latarnia", "opis": "Jedno zdanie", "grupa": "tworz", "znak": "M8 2v3 M4 6h8l-1 7H5z"}}}   (znak: ścieżka SVG kreską, 16×16)
Okno na cudze sceny dostaje jeszcze cechę "czyta": ["<format>"]. Gra pod własnym adresem: "adres" zamiast "kod" i jedna linijka w jej stronie, zaraz niżej.
Okno stoi potem w „Co ma tu być?” obok wbudowanych. Nowa wersja to ten sam ruch na tej samej rzeczy (rzecz, wersja) z nowym kodem.
`.split('\n');
