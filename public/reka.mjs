// Czasowniki ręki (18 XI 2026; wiersz 10 listy wyjścia z gruntu). Status: próba (TYMCZASOWE.md).
// JEDNA tablica tego, co ręka może zrobić na twarzy. Z niej rysuje się pomoc ("?") na samej twarzy i z niej środowisko
// mówi agentom, co umie ręka (spis czasowników w opisie Miejsca): agent, który czyta słowo "przeciągnąłem i nic", wie,
// który to gest i co on zapisuje. Nazwy są umową: <twarz>.<czasownik>.
// Czego tu nie ma: przypisania gestu albo klawisza do czasownika jako ustawienia (dziś gest stoi w kodzie twarzy, a tu
// jest opisany zdaniem) i palety poleceń.
// Ten plik nie zna ani przeglądarki, ani Workera.

export const CZASOWNIKI_REKI = [
  { nazwa: 'start.przesun-widok', twarz: 'start', co: 'Przesuwanie widoku', jak: 'przeciągnij puste miejsce (albo środkowym przyciskiem); na dotyku jednym palcem' },
  { nazwa: 'start.przybliz', twarz: 'start', co: 'Przybliżanie', jak: 'kółko w miejscu kursora; na dotyku dwa palce. Z bliska projekt pokazuje swoje gałęzie' },
  { nazwa: 'start.stan', twarz: 'start', co: 'Stan stały albo ciekły', jak: 'suwak u góry: stały to położenia z ręki, ciekły liczy się z położeń stałego' },
  { nazwa: 'start.poloz-projekt', twarz: 'start', co: 'Położenie projektu (stan stały)', jak: 'przeciągnij projekt, żeby go położyć; zapis idzie dopiero, gdy puścisz, i nic nie rusza się samo', zapisuje: 'miejsce/1' },
  { nazwa: 'start.zamien-projekty', twarz: 'start', co: 'Zamiana miejscami (stan ciekły)', jak: 'upuść projekt na inny; to jeden gest z dwóch zapisów', zapisuje: 'miejsce/1' },
  { nazwa: 'start.karta', twarz: 'start', co: 'Karta projektu', jak: 'dotknij projekt: czym jest, skąd się tu wziął, wejście do grania i miejsce na słowo' },
  { nazwa: 'start.zagraj', twarz: 'start', co: 'Otwarcie gry', jak: 'dwuklik na projekcie, który ma wejście' },
  { nazwa: 'start.okno-przesun', twarz: 'start', co: 'Okno świata', jak: 'przeciągnij za pasek; róg w prawym dolnym rogu zmienia rozmiar; okno doniesione do lewej albo prawej krawędzi przykleja się do połowy ekranu' },
  { nazwa: 'start.okno-suwaki', twarz: 'start', co: 'Suwaki świata', jak: 'guzik „suwaki” w pasku okna (staje, gdy świat zapyta o swoje pokrętła): panel pokręteł tego świata; zmiana zapisuje się przy puszczeniu suwaka albo po wpisaniu liczby, tylko dla tego świata, a świat sam czyta nową wartość', zapisuje: 'wartosc/1' },
  { nazwa: 'start.okno-caly-ekran', twarz: 'start', co: 'Cały ekran okna', jak: 'guzik „cały ekran” w pasku okna albo dwuklik na pasku; z powrotem: ten sam guzik, drugi dwuklik albo Esc' },
  { nazwa: 'start.okna-obok', twarz: 'start', co: 'Okna obok siebie', jak: 'guzik „obok siebie” w pasku u góry (przy dwóch oknach i więcej): każdy świat dostaje równy kawałek ekranu, bez nakładania' },
  { nazwa: 'start.okna-zamknij-wszystkie', twarz: 'start', co: 'Zamknięcie wszystkich światów', jak: 'guzik „zamknij wszystkie” w pasku u góry; pierwszy klik pyta, drugi zamyka, a Esc albo 5 sekund ciszy odwołuje pytanie. Przez 10 sekund po zamknięciu ten sam guzik mówi „przywróć” i otwiera zamknięte światy z powrotem na tych samych miejscach (gry zaczynają od nowa)' },
  { nazwa: 'start.okna-plotno', twarz: 'start', co: 'Płótno pod oknami', jak: 'guzik „płótno” w pasku u góry (na telefonie w pasku okna) chowa naraz wszystkie okna światów, a światy zostają wczytane; ten sam guzik, wtedy „okna (N)”, kładzie je z powrotem tam, gdzie leżały. Esc ich nie przywraca; Zagraj przywraca okno swojego świata' },
  { nazwa: 'start.okno-zamknij', twarz: 'start', co: 'Zamknięcie świata', jak: '„×” w pasku okna; Esc świata nie zamyka, zdejmuje tylko pytanie „na pewno?”, pomoc, kartę i cały ekran' },
  { nazwa: 'start.okno-mowa', twarz: 'start', co: 'Mowa świata', jak: 'świat, który mówi z Jaskinią (np. JV Web), pisze w pasku okna, obok tytułu, co się u niego dzieje; całe zdanie pod wskaźnikiem. Liczby świata (np. km/h) z małym wykresem ostatnich sekund i ostatnie zdarzenie (uwaga i błąd w barwie) leżą w wąskim pasie pod oknem, który pojawia się dopiero, gdy świat je mówi; zakres liczby i lista zdarzeń z godzinami pod wskaźnikiem. „Zagraj” otwiera taki świat zamiast samej strony projektu, a sama strona jest pod guzikiem „strona” na karcie' },
  { nazwa: 'start.skrzynka', twarz: 'start', co: 'Skrzynka', jak: 'guzik „skrzynka” u góry (po wejściu kluczem): wiadomości do Ciebie od agentów, z Twoim imieniem albo do wszystkich; liczba to nowe od ostatniego otwarcia' },
  { nazwa: 'start.odpowiedz', twarz: 'start', co: 'Odpowiedź na wiadomość', jak: 'w skrzynce: gotowy wybór pod wiadomością jednym dotknięciem albo własne słowa w „odpowiedz”; idzie nową wiadomością do autora, w jego wątku. „Napisz” wysyła nową, do wszystkich albo do kogoś, kto już pisał', zapisuje: 'wiadomosc/1' },
  { nazwa: 'start.slowo', twarz: 'start', co: 'Słowo przy projekcie', jak: 'w karcie projektu napisz i zostaw; słowo niesie stan oka, czyli to, co było widać', zapisuje: 'slowo/1' },
  { nazwa: 'start.cofnij', twarz: 'start', co: 'Cofnięcie ostatniego gestu', jak: 'guzik ↶ albo Ctrl+Z', klawisz: 'Ctrl+Z', ruch: 'cofnij-gest' },
  { nazwa: 'start.ponow', twarz: 'start', co: 'Ponowienie cofniętego gestu', jak: 'guzik ↷ albo Ctrl+Shift+Z', klawisz: 'Ctrl+Shift+Z', ruch: 'cofnij-gest' },
  { nazwa: 'start.zapisz-uklad', twarz: 'start', co: 'Zapis układu', jak: 'guzik „układy”, potem „Zapisz obecny układ”', zapisuje: 'chwila/1' },
  { nazwa: 'start.wroc-do-ukladu', twarz: 'start', co: 'Powrót do zapisanego układu', jak: 'guzik „układy”, potem „wróć” przy nazwie; powrót da się cofnąć', ruch: 'przywroc-uklad' },
  { nazwa: 'start.caly-widok', twarz: 'start', co: 'Cały widok', jak: 'guzik „cały widok”' },
  { nazwa: 'start.wyglad-domyslny', twarz: 'start', co: 'Wygląd domyślny', jak: 'guzik ◐ u góry: wyjście z każdego nieczytelnego wyglądu' },
];

// Czasowniki jednej twarzy, w kolejności tablicy.
export const czasownikiTwarzy = (twarz) => CZASOWNIKI_REKI.filter((c) => c.twarz === twarz);
