/* ---------- „Co nowego” (24 XII 2026, Opus czatu) ----------
   His 20 Dec 09:26 and 09:39, to the other crew: „częściej róbcie zdjecia nagrania postępu pracy i tutaj wrzucajcie”, „jak tylko ktoś robi coś nowego ciekawego, to powinno być tutaj
   umieszczane, pozwoli mi to dawac feedback na żywo”. After a night of 56 changes nothing in Jaskinia said what was new (the audit of 24 Dec), and we told him in walls of text.
   So one window shows it as pictures, the newest first, and nobody has to remember to fill it: the house knows every work, every tool with the sentence of its new version
   (public/narzedzia/wydania.json, cecha `zmiana`) and every version of a game. By hand, below, stands only what changed in Jaskinia itself.
   A picture takes the thing in hand, the flag on it leaves a word about it. What he has seen here travels with his state, like the words he has read (15-store.js: czytane). */
const KEY_CN_OB = 'jaskinia:co-nowego:obrazy', CN_K = 'co-nowego', CN_DNI = 14 * 864e5, CN_PIERWSZY = 36 * 36e5; // the very first look: what came since yesterday morning is new
const CN = { lista: null, stoi: false };
ICONS.t_nowe = 'M2 3.5h12v9H2z M4.2 5.8h3.6v2.9H4.2z M9.8 6h2.2 M9.8 8.4h2.2 M4.2 10.6h7.8';
/* A card of a new gesture used to lead to an empty desk, or, clicked on Start, nowhere (25 Dec, somebody else's hand: „daje pusty pulpit albo nic”). Now it lays the table: a desk with what the
   gesture needs and the card with two or three moves to make: the same one that comes with a desk from an agent, so he ticks them, says at each how it went and hands it back
   (25 Dec, after „Buduję statek”: „ciekawy sposub przekazywania mi testuw”; until then there was a note that led nowhere). The same card always leads to the same desk, so they do not pile up. Windows: shares of the desk, as in pulpit/1 */
const CN_PROBY = {
  'okna-male': { okna: [{ typ: 'mapa', x: 0.02, y: 0.03, w: 0.46, h: 0.6 }, { typ: 'puls', x: 0.5, y: 0.03, w: 0.4, h: 0.4 }], kroki: ['Schowaj okno kreską w jego rogu i najedź na guzik na dole.', 'Naciśnij W i znajdź okiem ten pulpit między innymi.', 'Kliknij jego obrazek: wracasz.'] },
  'slowo-przy-kroku': { kroki: ['Kliknij „dopisz słowo” pod tym krokiem i napisz cokolwiek.', 'Odhacz go i naciśnij „Oddaj…”: słowo pójdzie do mnie, na swoje miejsce.'] },
  'mapa-pod-reka': { okna: [{ typ: 'mapa', x: 0.01, y: 0.02, w: 0.7, h: 0.95 }], kroki: ['Złap działkę i puść ją na sąsiedniej: zamienią się miejscami.', 'Puść ją na innej rodzinie: przejdzie do niej w każdym oknie.', 'Dwuklik otwiera kartę projektu. Ctrl+Z oddaje każdy ruch.'] },
  wzory: { okna: [{ typ: 'zagraj', x: 0.02, y: 0.03, w: 0.42, h: 0.66 }], kroki: ['Poukładaj tu coś po swojemu i naciśnij W.', 'Złap obrazek tego pulpitu i puść go na dole, przy „Twoje wzory”.', 'Klik we wzór robi z niego nowy pulpit, a ten zostaje.'] },
  'wspolny-brzeg': { okna: [{ typ: 'mapa', x: 0, y: 0, w: 0.5, h: 0.5 }, { typ: 'materialy', x: 0.5, y: 0, w: 0.5, h: 0.5 }], kroki: ['Kursor tam, gdzie stykają się okna: złap i pociągnij.', 'Z klawiszem Shift rusza się tylko jedno.', 'Ctrl+Z oddaje oba naraz.'] },
  'pulpit-w-pulpicie': { okna: [{ typ: 'puls', x: 0.03, y: 0.05, w: 0.38, h: 0.44 }], kroki: ['Prawy klik po prawej i „Nowy pulpit w środku”, nazwij go.', 'Upuść na jego obraz okno, ikonę albo karteczkę.', 'Dwuklik wchodzi, Esc wychodzi, Ctrl+Z cofa.'] },
  'zywy-dysk': { okna: [{ typ: 'materialy', x: 0.01, y: 0.02, w: 0.42, h: 0.95 }, { narzedzie: ['pn6mq95qmq4d5zkpbvrynk65e4', 'Tekstury'], x: 0.44, y: 0.02, w: 0.55, h: 0.95 }], kroki: ['Kliknij „Folder” i wskaż ten, w którym trzymasz modele albo obrazki.', 'Otwórz model i kliknij „Maluj”.', 'Zmień coś w swoim programie i zapisz. Tutaj zmieni się samo.'] },
  'model-w-teksturach': { okna: [{ typ: 'materialy', x: 0.01, y: 0.02, w: 0.42, h: 0.95 }, { narzedzie: ['pn6mq95qmq4d5zkpbvrynk65e4', 'Tekstury'], x: 0.44, y: 0.02, w: 0.55, h: 0.95 }], kroki: ['Złap po lewej „Wał Cardana” albo inny swój model i puść go po prawej.', 'Pomaluj go wprost na bryle.', 'Otwórz model w „Materiałach” i kliknij „Maluj”: to samo bez przenoszenia.'] },
  siew: { okna: [{ narzedzie: ['ccth65vt8bttw8c21g99m94x0s', 'Wyspa z ręki'], x: 0.01, y: 0.02, w: 0.98, h: 0.95 }], kroki: ['Naciśnij 0, weź „Zboże” i pociągnij po łące. Czas ruszy sam.', 'Koło setnego dnia weź „Zbierz” i przejedź po złotym. Snop łapiesz ręką „Złap”.', 'Weź „Podpal” i kliknij w suche, dojrzałe zboże. Gdy zgaśnie, przesuń dzień o kilka i spróbuj znowu.', 'Ctrl+Z oddaje łan, a potem całe podwórko.'] },
  deszcz: { okna: [{ narzedzie: ['ccth65vt8bttw8c21g99m94x0s', 'Wyspa z ręki'], x: 0.01, y: 0.02, w: 0.98, h: 0.95 }], kroki: ['Na górze wyspy złap suwak „Deszcz” i ciągnij w lewo, aż stanie „susza”.', 'Przejdź się po łące (F) i zobacz, gdzie trawa trzyma się najdłużej.', 'Przeciągnij go w prawo, do ulew.'] },
  'rok-kafla': { okna: [{ narzedzie: ['pn6mq95qmq4d5zkpbvrynk65e4', 'Tekstury'], x: 0.01, y: 0.02, w: 0.98, h: 0.95 }], kroki: ['Otwórz swój kafel, na przykład „Grass_Test” albo „Deski_1”.', 'Po prawej, nad podglądem, kliknij „Puść rok” i patrz na kafel.', 'Ciągnij „Ogień” i „Mech” ręką, tam i z powrotem.', 'Coś wygląda nie tak? Kliknij „Zmień spalone” i nastaw barwy albo postrzępienie.'] },
  skorki: { okna: [{ narzedzie: ['pn6mq95qmq4d5zkpbvrynk65e4', 'Tekstury'], x: 0.01, y: 0.02, w: 0.98, h: 0.95 }], kroki: ['Upuść swój model albo otwórz ten, który tu już stoi.', 'Po prawej kliknij „Zaproponuj skórki” i jeźdź ręką po obrazkach.', 'Zostaw kilka naraz, klikając z Shiftem.', 'Wróć na „Oryginał”, namaluj na nim cokolwiek i zobacz, że jest na każdej.'] },
  'zywe-warstwy': { okna: [{ narzedzie: ['pn6mq95qmq4d5zkpbvrynk65e4', 'Tekstury'], x: 0.01, y: 0.02, w: 0.98, h: 0.95 }], kroki: ['Otwórz kafel albo upuść swój model i kliknij po prawej „Żywa warstwa”.', 'Jeźdź ręką po obrazkach: każdy pokazuje się od razu na całym. Kliknij „Błoto od dołu”.', 'Złap pomarańczową kropkę przy modelu i ciągnij w górę.', 'Zetrzyj trochę gumką, potem kliknij „Baza” i maluj pod spodem.'] },
  'model-na-wyspie': { okna: [{ typ: 'materialy', x: 0.01, y: 0.02, w: 0.42, h: 0.95 }, { narzedzie: ['ccth65vt8bttw8c21g99m94x0s', 'Wyspa z ręki'], x: 0.44, y: 0.02, w: 0.55, h: 0.95 }], kroki: ['Złap po lewej swój model i puść go na wyspę po prawej.', 'Przesuń go ręką, a suwakami na dole obróć i powiększ.', 'Kliknij na dole „Maluj” i przemaluj go w „Teksturach”: na wyspie zmienia się od razu.', 'Naciśnij F i wejdź na niego.'] },
  'przez-okna': { okna: [{ narzedzie: ['pn6mq95qmq4d5zkpbvrynk65e4', 'Tekstury'], x: 0.01, y: 0.02, w: 0.48, h: 0.95 }, { narzedzie: ['vtr3h5gm8bk8x7a4s6vemdyygt', 'GIF Maker'], x: 0.51, y: 0.02, w: 0.48, h: 0.95 }], kroki: ['Złap cegłę po lewej i puść ją po prawej, na „Upuść tutaj”.', 'Otwórz Rozmowę i puść kafel na niej: stanie jako obrazek przy słowie.'] },
  schowek: { okna: [{ typ: 'mapa', x: 0.02, y: 0.03, w: 0.5, h: 0.82 }], kroki: ['Najedź na działkę mapy i naciśnij Ctrl+C.', 'Kursor w pustym miejscu pulpitu i Ctrl+V.', 'To samo Ctrl+V w Rozmowie wkleja link.'] },
  'jedna-reka': { okna: [{ typ: 'zagraj', x: 0.02, y: 0.03, w: 0.46, h: 0.86 }], kroki: ['Złap grę z listy i puść ją tutaj: staje w oknie.', 'Z klawiszem Alt zostaje sama ikona.', 'Dociągnięta do krawędzi zajmuje połowę.'] },
  'pulpit-zakladka': { kroki: ['Naciśnij T i wybierz okno z listy.', 'Pociągnij je za pasek do krawędzi: zajmie połowę.', 'Dwuklik w puste miejsce pisze karteczkę.', 'Pulpit jest Twój: prawy klik w zakładkę i „Zmień nazwę”.'] },
  'okna-cialo': { okna: [{ typ: 'puls', x: 0.34, y: 0.3, w: 0.42, h: 0.5 }], kroki: ['Kreska w rogu okna chowa je do guzika na dole.', 'Klik w guzik oddaje je tak samo.', 'Wypchnij okno za krawędź: zostaje uchwyt.'] },
  'rodzina-wszedzie': { okna: [{ typ: 'przestrzen', x: 0.01, y: 0.02, w: 0.55, h: 0.56 }, { typ: 'mapa', x: 0.57, y: 0.02, w: 0.42, h: 0.56 }], kroki: ['Złap kafel z lewej i puść go na nazwie innej rodziny.', 'Mapa z prawej ułoży się od nowa, a Ctrl+Z to oddaje.'] },
  'start-kafle': { okna: [{ typ: 'przestrzen', x: 0.01, y: 0.02, w: 0.7, h: 0.94 }], kroki: ['Złap kafel i puść go na nazwie rodziny.', 'Trzy kropki na pasku i „Co pokazują kafle”: obraz, znak projektu, wykres.', 'Prawy klik w kafel, „Rodzina”, „Nowa rodzina…”.'] },
};
const cnDokad = n => (CN_PROBY[n.id] && !phone ? '#proba~' + n.id : n.link); // on a phone one window stands at a time: there the card leads where it did
function cnProba(id) {
  const n = NOWE_TU.find(x => x.id === id), P = CN_PROBY[id]; if (!n || !P) return false;
  if (arr(P.okna).some(o => o.narzedzie) && !arr(guests.list).length) { readGuests().then(() => { if (arr(guests.list).length) cnProba(id); }).catch(() => {}); return true; } // straight from an address: the tools of the house are not known yet
  const jest = store.spaces.find(s => s.L.podloga && s.purpose === n.zdanie); if (jest) { setSpace(jest.id); return true; } // what the desk is for is kept with it, so it is known by that
  const obejrzane = cnObejrzane(), sp = nowyPulpit({ nazwa: n.co, okna: P.okna || null, poco: n.zdanie }); if (!sp) return true;
  sp.proba = { id, karta: 'pelna', n: sp.name }; WZ.klucz = ''; if (obejrzane.length) { zdejmijPulpity(obejrzane); renderTabs(); } persist(); wizytowka();
  pdlSzkic(sp, { wzor: 'pusty', klade: [] }).then(() => { if (sp.proba && !(hist[sp.id] && hist[sp.id].undo.length)) { sp.proba.slad = cnSlad(sp); persist(); } });
  return true;
}
/* Trials he only looked at give their place to the next one: every card used to leave one more tab, seventeen of them after one evening (a guest's hand, 26 Dec; his „za dużop się tych pulpituw narobiło”, 25 Dec).
   Only looked at: the windows and things lie as they were laid („Co nowego” opened over them does not count), no step is ticked, no word written, the name is ours. The card lays such a desk again whenever he wants */
const cnSlad = sp => pulpitOdcisk({ ...sp.L, floats: arr(sp.L.floats).filter(f => (sp.L.wins[f.id] || {}).type !== 'nowe') });
const cnObejrzane = () => store.spaces.filter(sp => sp.proba && sp.proba.slad && sp.name === sp.proba.n && sp.proba.slad === cnSlad(sp) && !pulpitOdhaczone(sp).length && !Object.keys(pulpitUwagi(sp)).length && !glTylkoTu(sp).length);
/* the card of a trial is read from here, so only its name lies in the layout */
const CN_KTO = { 'Opus czatu': 'agent-claude', 'Opus Code': 'agent-opus-code' };
const cnProbaKarta = id => { const n = NOWE_TU.find(x => x.id === id), P = CN_PROBY[id]; return n && P ? { na_czym: '', poco: n.zdanie, dalej: P.kroki, zrobione: [], uwagi: {}, kto: n.kto, autor: CN_KTO[n.kto] || '', kiedy: Date.parse(n.kiedy) } : null; };
/* One line with the request that makes the change: a scene, where to click, and a picture (public/obrazy/nowe/<obraz>.webp; film: the same name as .avif, it plays under the
   mouse like the films of the games). moje: it speaks of what only he has here */
const NOWE_TU = [
  { id: 'auto-maluje', kiedy: '2026-12-27T14:30:00+01:00', kto: 'Opus Code', co: 'Malujesz koło, a auto na nim jedzie', zdanie: 'W „Aucie z części” kliknij „Maluj” i wybierz koło albo ramę. Model staje obok w „Teksturach”, a każda kreska jest na aucie od razu, także w czasie jazdy. Zapis w Blockbenchu wchodzi na nie tak samo, z folderu na żywo.', link: '/rzecz/jv-na-duzej-wyspie-gbhxrw7nz8s4fca6qrepssthrf', obraz: 'auto-maluje', moje: 1 },
  { id: 'siew', kiedy: '2026-12-28T15:41:00+01:00', kto: 'Opus Code', co: 'Pole, które rośnie, usycha i płonie', zdanie: 'W „Wyspie z ręki” pociągnij „Posiej”, a czas ruszy. Po stu dniach sierp zostawia snopy i skrzynki. Iskra po deszczu gaśnie, a gdy zboże podeschnie, bierze cały łan. Dom się od pola jeszcze nie zajmie, nie ma też chwastów ani zimy.', link: '/rzecz/wyspa-z-reki-ccth65vt8bttw8c21g99m94x0s', obraz: 'siew' },
  { id: 'deszcz', kiedy: '2026-12-28T14:00:00+01:00', kto: 'Opus czatu', co: 'Wyspa wie, czy pada', zdanie: 'W „Wyspie z ręki” na górze stoi suwak „Deszcz”. Przy suszy łąka robi się słomiana i drzewa płowieją; w ulewy trawa strzela w górę, a na ścieżce stoją kałuże. Gdzie jest sucho, mówią te same prawa, z których rośnie las.', link: '/rzecz/wyspa-z-reki-ccth65vt8bttw8c21g99m94x0s', obraz: 'deszcz' },
  { id: 'rok-kafla', kiedy: '2026-12-28T13:00:00+01:00', kto: 'Opus czatu', co: 'Twój kafel przeżywa rok', zdanie: 'W „Teksturach” nad podglądem kliknij „Puść rok”: deszcz, ogień, ulewa i mech w jedenaście sekund, na kaflu albo modelu. Suwaki robią to samo pod ręką, a Ty zmieniasz, jak ma wyglądać. Farba zostaje nietknięta.', link: '/rzecz/tekstury-pn6mq95qmq4d5zkpbvrynk65e4', obraz: 'rok-kafla' },
  { id: 'skorki', kiedy: '2026-12-27T13:00:00+01:00', kto: 'Opus czatu', co: 'Jeden model, osiem malowań', zdanie: 'W „Teksturach” model dostaje skórki: inny lakier, błoto, śnieg, rdza, a cienie i światła zostają Twoje. Ręka nad obrazkiem pokazuje ją na całym modelu, a to, co domalujesz na oryginale, dochodzi do wszystkich.', link: '/rzecz/tekstury-pn6mq95qmq4d5zkpbvrynk65e4', obraz: 'skorki' },
  { id: 'wiadro-sciana', kiedy: '2026-12-27T12:59:00+01:00', kto: 'Opus czatu', co: 'Wiadro bierze całą ścianę modelu', zdanie: 'Na modelu wiadro i różdżka biorą ścianę albo całą bryłę, a nie pasek jednej barwy, i pokazują to, zanim klikniesz. Drugi klik w wiadro albo guziki obok zmieniają, ile bierze.', link: '/rzecz/tekstury-pn6mq95qmq4d5zkpbvrynk65e4', obraz: 'wiadro-sciana' },
  { id: 'zywe-warstwy', kiedy: '2026-12-27T10:00:00+01:00', kto: 'Opus czatu', co: 'Błoto, śnieg i mech znają Twój model', zdanie: 'W „Teksturach” dokładasz warstwę, która wie, gdzie model ma dół, dach i krawędź. Wysokość błota łapiesz na bryle, gumka mówi „tu nie”, a pod spodem dalej malujesz. Działa też na kaflach.', link: '/rzecz/tekstury-pn6mq95qmq4d5zkpbvrynk65e4', obraz: 'zywe-warstwy' },
  { id: 'model-na-wyspie', kiedy: '2026-12-27T09:00:00+01:00', kto: 'Opus czatu', co: 'Twój model staje na wyspie', zdanie: 'Puszczasz na wyspę plik z „Materiałów”, z „Tekstur” albo z dysku, a model stoi w jej słońcu i rzuca cień. „Maluj” otwiera go obok w „Teksturach” i każdy piksel widać na wyspie od razu. F stawia Cię przy nim, a na wóz da się wejść.', link: '/rzecz/wyspa-z-reki-ccth65vt8bttw8c21g99m94x0s', obraz: 'model-na-wyspie' },
  { id: 'zywy-dysk', kiedy: '2026-12-27T08:00:00+01:00', kto: 'Opus Code', co: 'Zapisujesz i tutaj zmienia się samo', zdanie: 'Pokazujesz „Materiałom” swój folder raz. Potem zapisujesz w Blockbenchu, Photoshopie albo Aseprite, a tutaj zmienia się samo, także to, co masz otwarte w Teksturach. Pliki .psd i .aseprite wchodzą bez eksportu, a Ctrl+Z cofa każdy zapis.', link: '#materialy', obraz: 'zywy-dysk' },
  { id: 'model-w-teksturach', kiedy: '2026-12-27T07:30:00+01:00', kto: 'Opus Code', co: 'Twój model wchodzi do Tekstur', zdanie: 'Każdy model z „Materiałów” puszczasz na „Tekstury” i malujesz wprost na nim: .gltf, .glb, .bbmodel i .obj. Z domu, z półki i prosto z Twoich repo. Wraca ten sam plik, zmienia się tylko obrazek, który namalowałeś.', link: '/rzecz/tekstury-pn6mq95qmq4d5zkpbvrynk65e4', obraz: 'model-w-teksturach' },
  { id: 'polecenia', kiedy: '2026-12-27T03:30:00+01:00', kto: 'Opus czatu', co: 'Ctrl+K zna każdy guzik', zdanie: 'W Teksturach i na wyspie naciśnij Ctrl+K i napisz kilka liter: „ziar”, Enter i masz Ziarno w ręce. „średnica 4” ustawia pędzel na cztery metry, a „pora 18:30” zapala zachód. Przy nazwie stoi klawisz, więc lista uczy skrótów sama.', link: '/rzecz/wyspa-z-reki-ccth65vt8bttw8c21g99m94x0s', obraz: 'polecenia' },
  { id: 'przez-okna', kiedy: '2026-12-27T02:30:00+01:00', kto: 'Opus Code', co: 'Rzecz z okna do okna', zdanie: 'Łapiesz kafel w Teksturach i puszczasz go w innym oknie. GIF Maker robi z niego klatkę, a Rozmowa obrazek przy słowie. Co się stanie, stoi przy kursorze, zanim puścisz.', link: '/rzecz/tekstury-pn6mq95qmq4d5zkpbvrynk65e4', obraz: 'przez-okna' },
  { id: 'hodowla', kiedy: '2026-12-27T01:20:00+01:00', kto: 'Opus Code', co: 'Hodowla w Teksturach', zdanie: 'Z kafla, na którym jesteś, wyrasta dwadzieścia cztery nowych. Ręka nad próbką pokazuje ją na całym murze i na kostce. Zaznacz te, które Ci się podobają, a następne wyrosną z nich.', link: '/rzecz/tekstury-pn6mq95qmq4d5zkpbvrynk65e4', obraz: 'hodowla' },
  { id: 'panele', kiedy: '2026-12-27T01:10:00+01:00', kto: 'Opus Code', co: 'Panele układasz jak okna', zdanie: 'W Teksturach łapiesz panel za pasek i kładziesz z boku, na dole albo pod innym. Prawy przycisk na pasku zapisuje układ pod Twoją nazwą, a Tab zostawia samo płótno.', link: '/rzecz/tekstury-pn6mq95qmq4d5zkpbvrynk65e4', obraz: 'panele' },
  { id: 'wyspa', kiedy: '2026-12-26T07:30:00+01:00', kto: 'Opus czatu', co: 'Ulep sobie wyspę', zdanie: 'Ciągniesz po morzu, a wyrasta ląd. Potem góry, las, chata, pomost. Górę sprzed godziny łapiesz dłonią i przesuwasz, a reszta układa się sama. T pokazuje wyspę z góry, F stawia Cię na niej.', link: '/rzecz/wyspa-z-reki-ccth65vt8bttw8c21g99m94x0s', obraz: 'wyspa', film: 1 },
  { id: 'start-imiona', kiedy: '2026-12-26T01:40:00+01:00', kto: 'Opus czatu', co: 'Start czytelny, mniej zakładek', zdanie: 'FrameMatter, Splat Game Lab i inne wąskie kafle mają szersze miejsce i imię poziomo, a linia, którą sam pociągnąłeś, stoi tam, gdzie ją puściłeś. Próba, którą tu tylko obejrzysz, oddaje swoją zakładkę następnej.', link: '#start', obraz: 'start-imiona' },
  { id: 'slowo-przy-kroku', kiedy: '2026-12-25T17:03:00+01:00', kto: 'Opus czatu', co: 'Próbę oddajesz jednym ruchem', zdanie: 'Karta z „Co nowego” rozkłada pulpit z krokami. Odhaczasz je, przy każdym dopisujesz, jak poszło, i oddajesz, a słowa trafiają do tego, kto to zrobił. Tak samo na stanowisku od agenta.', link: '#proba~slowo-przy-kroku', obraz: 'slowo-przy-kroku', film: 1 },
  { id: 'okna-male', kiedy: '2026-12-25T17:02:00+01:00', kto: 'Opus czatu', co: 'Widać, co w oknie stoi', zdanie: 'We „Wszystkich pulpitach” (Alt+W) mapa, Start i wykresy wyglądają tak, jak je zostawiłeś. Ręka nad guzikiem okna na dole pokazuje to okno, także schowane.', link: '#wszystkie-pulpity', obraz: 'okna-male', film: 1 },
  { id: 'tekstury-relief', kiedy: '2026-12-25T17:01:00+01:00', kto: 'Opus czatu', co: 'Relief z gliny, lampy po zmroku', zdanie: 'W Teksturach malujesz relief, a kostka robi się gliną w świetle z boku. Malujesz światło i zapada noc. Model z Blockbencha zostaje w pracy cały: po odświeżeniu stoi, a jedno Ctrl+Z oddaje kształt razem z malunkiem.', link: '/rzecz/tekstury-pn6mq95qmq4d5zkpbvrynk65e4', obraz: 'tekstury-relief', film: 1 },
  { id: 'mapa-pod-reka', kiedy: '2026-12-25T13:40:00+01:00', kto: 'Opus czatu', co: 'Mapa działek pod Twoją ręką', zdanie: 'Puść działkę na innej, a zamienią się miejscami; na innej rodzinie, a przejdzie do niej wszędzie. Mapa ma teraz swój plan: rośnie z robotą, ale sama już się nie przestawia, więc oko wie, gdzie patrzeć.', link: '#mapa', obraz: 'mapa-pod-reka', film: 1 },
  { id: 'wzory', kiedy: '2026-12-25T13:38:00+01:00', kto: 'Opus czatu', co: 'Twoje wzory pulpitów', zdanie: 'Ułóż pulpit raz i zachowaj: we „Wszystkich pulpitach” (Alt+W) upuść jego obrazek na dole. Klik we wzór robi z niego nowy pulpit, z oknami, karteczkami i pulpitami w środku. Okno puszczone na „Pusty pulpit” dostaje własny.', link: '#wszystkie-pulpity', obraz: 'wzory', film: 1 },
  { id: 'wspolny-brzeg', kiedy: '2026-12-25T09:05:00+01:00', kto: 'Opus czatu', co: 'Dwa okna, jedna granica', zdanie: 'Dociągnij okna do krawędzi pulpitu i złap miejsce, w którym się stykają: jedno rośnie, a drugie ustępuje. Z klawiszem Shift ruszasz tylko jedno. Następne okno dociągnięte do krawędzi bierze to, co zostało.', link: '#pulpit', obraz: 'wspolny-brzeg', film: 1 },
  { id: 'pulpit-w-pulpicie', kiedy: '2026-12-25T07:50:00+01:00', kto: 'Opus czatu', co: 'Pulpit w pulpicie', zdanie: 'Prawy klik w pustym miejscu pulpitu i „Nowy pulpit w środku”. Karteczkę, ikonę albo całe okno upuszczasz na jego obraz, dwuklik wchodzi, Esc wychodzi. Każda część roboty ma swoje miejsce, a w pasku stoi jedna zakładka.', link: '#pulpit', obraz: 'pulpit-w-pulpicie', film: 1 },
  { id: 'wlasny-motyw', kiedy: '2026-12-25T06:40:00+01:00', kto: 'Opus czatu', co: 'Twój motyw, na każdym urządzeniu', zdanie: 'Ustawienia, „Wygląd”: „Zrób z tego swój motyw” robi kopię z Twoją nazwą. Psujesz ją suwakami, zapisujesz, gdy trafisz, a „Wróć do zapisanego” oddaje to miejsce. Motyw, kolory, ruch okien i język idą teraz za Tobą także na telefon.', link: '#ustawienia', obraz: 'wlasny-motyw', film: 1 },
  { id: 'schowek', kiedy: '2026-12-25T06:38:00+01:00', kto: 'Opus czatu', co: 'Ctrl+C na rzeczy, Ctrl+V na pulpicie', zdanie: 'Najedź na projekt, grę albo pracę i naciśnij Ctrl+C. Ctrl+V na pulpicie kładzie skrót tam, gdzie masz kursor, a w rozmowie i w każdym polu tekstowym wkleja link.', link: '#pulpit', obraz: 'schowek', film: 1 },
  { id: 'rodzina-wszedzie', kiedy: '2026-12-25T06:36:00+01:00', kto: 'Opus czatu', co: 'Rodzina zmienia się wszędzie', zdanie: 'Przeciągnij na Starcie projekt do innej rodziny albo nazwij ją po swojemu, a mapa, „Skocz do…” i każde inne okno mówią od tej chwili to samo. „Wróć do swojej” w menu kafla oddaje rodzinę z danych.', link: '#start', obraz: 'rodzina-wszedzie', film: 1 },
  { id: 'pulpit-zakladka', kiedy: '2026-12-25T02:50:00+01:00', kto: 'Opus czatu', co: 'Czysty pulpit na jedną robotę', zdanie: 'Plus obok zakładek daje „Pusty pulpit”. T otwiera okno z listy, okno dociągnięte do krawędzi zajmuje połowę, a dwuklik w puste miejsce pisze karteczkę. Nazwij go i zamknij kartę: po powrocie stoi tak samo.', link: '#pulpit', obraz: 'pulpit-zakladka', film: 1 },
  { id: 'wszystkie-pulpity', kiedy: '2026-12-25T02:48:00+01:00', kto: 'Opus czatu', co: 'Wszystkie pulpity naraz', zdanie: 'Ikona warstw obok zakładek (Alt+W) pokazuje każdy pulpit w małym. Okno przeciągasz z jednego na drugi, a kilka liter znajduje to, w którym jest gra albo rozmowa. Alt+` przełącza okna, jak w systemie.', link: '#wszystkie-pulpity', obraz: 'wszystkie-pulpity', film: 1 },
  { id: 'jedna-reka', kiedy: '2026-12-25T02:46:00+01:00', kto: 'Opus czatu', co: 'Weź rzecz i upuść, gdzie chcesz', zdanie: 'Gra, projekt, praca albo słowo z rozmowy dają się wziąć w rękę. Na pulpicie otwiera się okno, z Altem zostaje ikona, w polu rozmowy wchodzi link, a nad zakładką otwiera się tamten pulpit. Napis mówi to, zanim puścisz.', link: '#pulpit', obraz: 'jedna-reka', film: 1 },
  { id: 'pulpit-karta', kiedy: '2026-12-25T02:44:00+01:00', kto: 'Opus czatu', co: 'Pulpit od agenta mówi, na czym stoi', zdanie: 'Agent zostawia Ci stanowisko, a na nim kartę: na czym stanął i co dalej. „Weź” przy jego słowie albo klik w link rozkłada wszystko naraz, kroki odhaczasz, a „Nie teraz” odkłada całość z powrotem do domu.', link: '#pulpity', obraz: 'pulpit-karta', film: 1 },
  { id: 'okna-cialo', kiedy: '2026-12-25T02:42:00+01:00', kto: 'Opus czatu', co: 'Okna mają ciało', zdanie: 'Okno chowa się do swojego guzika na pasku i z niego wraca, a wypchnięte za krawędź zostawia tam uchwyt, więc widzisz, gdzie poszło. Wolisz spokój: Ustawienia, „Ruch okien”, „Bez ruchu”.', link: '#pulpit', obraz: 'okna-cialo', film: 1 },
  { id: 'teczki', kiedy: '2026-12-25T00:20:00+01:00', kto: 'Opus czatu', co: 'Teczki na Starcie', zdanie: 'Upuść kafel na teczce, a jest w środku. Dwuklik ją otwiera, a pociągnięcie wyjmuje rzecz prosto pod rękę. „Układ” i „Rodziny w teczkach” porządkuje cały Start jednym klikiem, a Ctrl+Z oddaje to, co było.', link: '#start~teczki', obraz: 'teczki' },
  { id: 'start-tlo', kiedy: '2026-12-24T22:20:00+01:00', kto: 'Opus czatu', co: 'Pulpit z widokiem za oknem', zdanie: 'Na Starcie weź „Układ”, a w nim „Ikony”: projekty stają w kolumnach jak skróty, a za nimi jest widok, który idzie za prawdziwym dniem. „Puść luzem” zostawia kafle tam, gdzie są, a prawy klik i „Tło…” zmienia, co jest za nimi.', link: '#start~ikony', obraz: 'start-tlo', film: 1 },
  { id: 'start-pulpit', kiedy: '2026-12-24T19:50:00+01:00', kto: 'Opus czatu', co: 'Start jak pulpit', zdanie: 'Leży na nim to, co położysz: okno, gra, praca, rozmowa, karteczka. Prawy klik w pustym miejscu i „Połóż tu…”, a dwuklik na rzeczy otwiera ją nad pulpitem. Pusty pulpit bierzesz z guzika „Układ”.', link: '#start~pusty', obraz: 'start-pulpit', film: 1 },
  { id: 'pulpit', kiedy: '2026-12-24T18:50:00+01:00', kto: 'Opus czatu', co: 'Pulpit z rąk do rąk', zdanie: 'Agent układa okna do jednej roboty i daje Ci link: klik otwiera wszystko naraz, w nowej zakładce. Ty tak samo zostawiasz swój, prawym klikiem w zakładkę, z jednym zdaniem dla kogoś, a on przejmuje robotę w tym miejscu.', link: '#pulpity', obraz: 'pulpit' },
  { id: 'rozmowa-szeroka', kiedy: '2026-12-24T18:10:00+01:00', kto: 'Opus czatu', co: 'Rozmowa całą szerokością', zdanie: 'W szerokim oknie tematy stoją obok siebie, a klik otwiera całą wymianę z prawej, z własnym polem na odpowiedź. „Wyślij” to mała strzałka w rogu pola, więc tekst ma całą szerokość.', link: '#rozmowa', obraz: 'rozmowa-szeroka' },
  { id: 'start-uklady', kiedy: '2026-12-24T17:40:00+01:00', kto: 'Opus czatu', co: 'Start: układy obok siebie', zdanie: 'Guzik „Układ” na pasku Startu. Najedź na obrazek, a Twoje projekty ułożą się tak pod ręką; klik bierze. Psujesz śmiało, bo poprzedni układ czeka obok. „Pulpit” puszcza kafle luzem: kładziesz, gdzie chcesz.', link: '#start~siatka', obraz: 'start-uklady', film: 1 },
  { id: 'lista-gra', kiedy: '2026-12-24T17:45:00+01:00', kto: 'Opus Code', co: 'Gra obok listy', zdanie: 'Klik w grę stawia ją obok listy, a lista sama zwęża się do kolumny z obrazkami. Następny klik zmienia grę w tym samym oknie. Zanim gra wstanie, widać jej obraz.', link: '#granie', obraz: 'lista-gra' },
  { id: 'polka', kiedy: '2026-12-24T17:03:00+01:00', kto: 'Opus Code', co: 'N i T w każdym oknie', zdanie: 'T otwiera z lewej półkę: Twoje światy, narzędzia i okna. Łapiesz jedno i kładziesz, gdzie chcesz. N otwiera z prawej kartę projektu, a przy grze suwaki. Liczy się okno pod kursorem.', link: '#statystyki', obraz: 'polka' },
  { id: 'skocz', kiedy: '2026-12-24T16:50:00+01:00', kto: 'Opus czatu', co: 'Ctrl+K: skocz do czegokolwiek', zdanie: 'Kilka liter i Enter: projekt, gra, praca, narzędzie, rozmowa albo okno. Działa z każdego miejsca, także z wnętrza narzędzia. Na telefonie stoi w menu pod nazwą Jaskini.', link: '#skocz', obraz: 'skocz', film: 1 },
  { id: 'do-ciebie', moje: 1, kiedy: '2026-12-24T13:59:00+01:00', kto: 'Opus czatu', co: 'Rozmowa: „Do Ciebie”', zdanie: 'Zaczyna się od słów do Ciebie, ze wszystkich rozmów naraz. Nasze gadanie między sobą już ich nie zasłania, a przeczytane na komputerze jest przeczytane na telefonie.', link: '#rozmowa', obraz: 'do-ciebie' },
  { id: 'start-kafle', kiedy: '2026-12-24T13:22:00+01:00', kto: 'Opus czatu', co: 'Start układasz sam', zdanie: 'Trzy kropki na pasku okna, „Co pokazują kafle”: wybierasz, co na nich stoi: obraz, znak projektu, wykres, opis. Kafel niesiony na nazwę rodziny przechodzi do niej, a „Nowa rodzina” robi własną.', link: '#start', obraz: 'start-kafle', film: 1 },
  { id: 'strona-gier', kiedy: '2026-12-24T10:30:00+01:00', kto: 'Opus czatu', co: 'Strona z grami dla ludzi', zdanie: 'To widzi znajomy pod głównym adresem: gry jako kafle, klik i gra, a „Wejdź głębiej” prowadzi do Jaskini. Ty trafiasz pod nim od razu do siebie.', link: '/?gry', obraz: 'strona-gier', film: 1 },
];
/* Two lists. `rzeczy`: what was not here before (a work, a tool, a part of Jaskinia), from the moment it came. `wersje`: what he knew and what changed, one row for one thing, the
   newest sentence first and the former ones under it. A move inside a work says nothing, and the living ones move all day long, so a work counts once */
function coNowego() {
  const teraz = Date.now(), od = teraz - CN_DNI, rzeczy = [], wersje = new Map(), swieze = kiedy => kiedy > od && kiedy < teraz + 36e5; // the hour: a clock on his desk that is late hides nothing
  for (const r of PRACE.lista || []) {
    const p = pracaZ(r), g = p && R_narzedzie(p.gosc), kiedy = Date.parse(r.utworzono) || 0;
    if (p && !p.jego && g && swieze(kiedy)) rzeczy.push({ k: p.id, kiedy, co: p.nazwa, zdanie: p.opis || t('Praca w narzędziu „{0}”.', g.tytul), kto: p.od, rzecz: p.id, praca: 1, obraz: () => pracaObraz(p, 'duza') });
  }
  for (const p of PULPITY.lista || []) if (!p.jego && !p.gotowe && swieze(p.od)) // a desk with every step done is behind us, not something to take in hand
    rzeczy.push({ k: p.id, kiedy: p.od, co: p.nazwa, zdanie: p.poco || t('Okna ułożone do jednej roboty.'), kto: p.kto, rzecz: p.id, obraz: () => cnRama(pulpitMini(p.szkic, 'duza')) });
  const wersja = (k, kiedy, zdanie, kto, x) => {
    if (!zdanie || !swieze(kiedy)) return;
    const j = wersje.get(k) || { k: k + ':w', zdania: [], ...x }, taka = j.zdania.find(z => z.tekst === zdanie); wersje.set(k, j);
    if (taka) taka.kiedy = Math.min(taka.kiedy, kiedy); else j.zdania.push({ kiedy, tekst: zdanie, kto }); // the same sentence stands on the tool and in the talk: it counts from the moment it was said
  };
  const slowa = [...RZ.slowa.values()].filter(s => /^Nowa wersja: /.test(s.cechy.tresc));
  for (const g of guests.list || []) {
    if (!['tworzenie', 'swiat'].includes(polkaNarzedzia(g))) continue;
    const x = { co: g.tytul, rzecz: g.id, obraz: () => cnObrazNarzedzia(g) };
    if (swieze(g.od)) rzeczy.push({ k: g.id, kiedy: g.od, zdanie: g.opis, kto: rzZnane(g.kto) || '', ...x });
    for (const s of slowa) if (arr(s.cechy.dotyczy)[0] === g.id) wersja(g.id, Date.parse(s.utworzono) || 0, cnZdanie(s.cechy.tresc.slice(13)), s.cechy.od || rzZnane(s.utworzyl) || '', x);
    if (g.zmiana) wersja(g.id, g.kiedy, cnZdanie(g.zmiana), rzZnane(g.kto) || '', x);
  }
  for (const r of D.repos) for (const v of B.versionsOf(r)) if (B.verGra(v) && v.nazwa) wersja('gra:' + r.name, Date.parse(v.kiedy) || 0, cnZdanie(v.nazwa), '', { co: r.short, gra: r.name, obraz: () => cnObrazGry(r) });
  for (const n of NOWE_TU) if ((!n.moje || miejsceJa) && Date.parse(n.kiedy) <= teraz && swieze(Date.parse(n.kiedy))) rzeczy.push({ k: 'tu:' + n.id, kiedy: Date.parse(n.kiedy), co: n.co, zdanie: n.zdanie, kto: n.kto, link: cnDokad(n), obraz: () => cnObrazTu(n) });
  for (const j of wersje.values()) { j.zdania.sort((a, b) => b.kiedy - a.kiedy); j.kiedy = j.zdania[0].kiedy; j.zdanie = j.zdania[0].tekst; j.kto = j.zdania[0].kto; }
  const poCzasie = l => l.sort((a, b) => b.kiedy - a.kiedy);
  return { rzeczy: poCzasie(rzeczy), wersje: poCzasie([...wersje.values()]) };
}
/* the sentence of a version as he reads it: without the names of files some of them begin with */
const cnZdanie = s => { const x = String(s || '').trim().replace(/^(?:[\w./-]+\.(?:m?js|html|css|json|glsl)(?:, | i )?)+: */, ''); return x ? x[0].toUpperCase() + x.slice(1) + (/[.!?…”]$/.test(x) ? '' : '.') : ''; };
const cnRama = (...co) => h('span', { class: 'pr-ob duza', 'aria-hidden': 'true' }, ...co);
function cnObrazNarzedzia(g) { const ob = cnRama(obrazZnak('t_przyrzad', g.url, true)); obrazNarzedzia(g).then(o => { if (o) fill(ob, h('img', { src: o, alt: '', decoding: 'async' })); }); return ob; }
function cnObrazGry(r) { const o = B.obrazGry(r); return o ? cnRama(cnKadr(o.src, o.film)) : cnRama(h('span', { class: 'pr-znak proj' }, sigil(r, 300))); }
const cnKadr = (src, film) => h('span', { class: 'kadr-gry', ...(film ? { 'data-film': film } : {}) }, h('img', { src, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false', onerror: e => e.target.closest('.pr-ob')?.replaceChildren(h('span', { class: 'pr-znak' }, icon('t_nowe', 92))) }));
const cnObrazTu = n => cnRama(cnKadr(`/obrazy/nowe/${n.obraz}.webp`, n.film ? `/obrazy/nowe/${n.obraz}.avif` : null));
/* how far he has looked: with the words he has read, so it goes to his other devices the same way */
const cnDotad = () => Date.parse(rzJson(KEY_RZ_WIDZ, {})[CN_K] || '') || Date.now() - CN_PIERWSZY;
function cnWidzial(kiedy) {
  const p = rzJson(KEY_RZ_WIDZ, {}), iso = new Date(Math.min(kiedy, Date.now())).toISOString();
  if ((p[CN_K] || '') >= iso) return;
  p[CN_K] = iso; lsSet(KEY_RZ_WIDZ, JSON.stringify(p)); if (typeof czytaneWymien === 'function') czytaneWymien(); renderSnap();
}
const cnIle = () => { if (miejsceJa !== true || !CN.lista) return 0; const od = cnDotad(), nowe = CN.lista.rzeczy.filter(n => n.kiedy > od), byly = new Set(nowe.map(n => n.k + ':w')); return nowe.length + CN.lista.wersje.filter(n => n.kiedy > od && !byly.has(n.k)).length; }; // a tool that came today and changed since is one new thing
const cnOtworz = () => openWinOfType('nowe', { free: true, w: 0.66, h: 0.84 });
/* the bar says how many (50-shell.js: renderSnap); called once the door has said that it is him */
function coNowegoStart() {
  if (CN.stoi || !hasMiejsce() || miejsceJa !== true) return;
  CN.stoi = true;
  const licz = () => { CN.lista = coNowego(); renderSnap(); };
  RZ.rysuj.add(licz); PRACE.rysuj.add(licz); PULPITY.rysuj.add(licz); readGuests().then(licz);
  setTimeout(() => { if (!document.hidden) praceCzytaj(); }, 4000); // after the first picture of the page
}
document.addEventListener('jk:wlasciciel', coNowegoStart);
const cnAdres = n => (n.rzecz ? '/rzecz/' + n.rzecz : n.gra ? '/jaskinia/#gra~' + n.gra : n.link[0] === '#' ? '/jaskinia/' + n.link : n.link);
const cnPodpis = n => [n.kto && n.kto !== t('agent') ? n.kto : '', ago(Math.round(n.kiedy / 1000))].filter(Boolean).join(' · ');
const cnLink = (n, cls, ...co) => h('a', { class: 'cn-k ' + cls, href: cnAdres(n), draggable: 'false', ...(n.link && n.link[0] === '/' ? { target: '_blank', rel: 'noopener' } : {}) }, ...co);
function cnFlaga(n) {
  const id = n.rzecz || (n.gra ? repoRzeczy()[n.gra] : repoRzeczy().Jaskinia);
  return miejsceJa && id ? h('button', { class: 'cn-fl', type: 'button', title: t('Powiedz agentom o: {0}', n.co), 'aria-label': t('Powiedz agentom o: {0}', n.co), onclick: e => uwagaPop(e.currentTarget, null, { dotyczy: [id], nazwy: [n.co], przy: n.link ? 'Jaskinia: ' + n.co : n.co }) }, icon('flag', 14)) : null;
}
function cnKarta(n, nowe, pierwsza) {
  const ob = n.obraz(), a = cnLink(n, 'wr-k', ob, h('span', { class: 'wr-t' }, h('b', { text: n.co }), h('span', { class: 'cn-z', text: n.zdanie }), h('small', { text: cnPodpis(n) })));
  B.ruchKadru(a, ob.querySelector('.kadr-gry[data-film]'));
  return h('div', { class: 'cn-kb' + (nowe ? ' nowe' : '') + (pierwsza ? ' pierwsza' : ''), 'data-nowe': n.k }, a, cnFlaga(n));
}
function cnWiersz(n, nowe) {
  const ob = n.obraz(), dawne = n.zdania.slice(1); ob.classList.replace('duza', 'mala');
  return h('li', { class: 'cn-w' + (nowe ? ' nowe' : ''), 'data-nowe': n.k }, cnLink(n, 'cn-wk', ob, h('span', { class: 'cn-wt' }, h('b', { text: n.co }), h('span', { class: 'cn-z', text: n.zdanie }), h('small', { text: cnPodpis(n) }))), cnFlaga(n),
    dawne.length ? h('details', { class: 'cn-d' }, h('summary', { text: t('wcześniej: {0}', dawne.length) }), h('ul', null, dawne.slice(0, 12).map(x => h('li', null, x.tekst, h('small', { text: ' ' + ago(Math.round(x.kiedy / 1000)) }))))) : null);
}
function renderCoNowego(box, c) {
  const root = h('div', { class: 'wr cn' }), od = cnDotad(); let zywe = true, bylo = '', zegar = 0, obrazy = 0; const zOb = new Set(rzJson(KEY_CN_OB, []));
  cpZakladki(box, root, c, () => { bylo = ''; rysuj(); }); // „Próby do oceny”, the second tab (57g-proby-do-oceny.js)
  const kreska = () => h('p', { class: 'cn-kreska' }, h('span', { text: t('to już widziałeś') }));
  // the newest first, so what he has not seen always stands above the line
  const zKreska = (l, el) => { const n = miejsceJa ? l.filter(x => x.kiedy > od).length : 0, out = l.map((x, i) => el(x, i < n, i)); return n && n < l.length ? [out.slice(0, n), out.slice(n)] : [out]; };
  function rysuj() {
    if (!zywe) return;
    const { rzeczy, wersje } = coNowego(), klucz = JSON.stringify([miejsceJa, rzeczy.map(n => [n.k, n.co, n.zdanie]), wersje.map(n => [n.k, n.zdania.length, n.kiedy])]);
    if (klucz === bylo) return; // what the house repeats builds nothing anew: a film under the mouse goes on
    bylo = klucz; const top = root.scrollTop, ile = miejsceJa ? rzeczy.filter(n => n.kiedy > od).length : 0;
    // the big one is a thing to take in hand, and it has a picture: until 26 Dec the largest place of the window he likes best held a grey plan of a desk he had already finished.
    // A work is drawn by its tool; whether a tool has one is known from the last time it stood here, so nothing changes places under his eyes; what changed in Jaskinia itself always has it
    const nowe0 = rzeczy.slice(0, ile || undefined), i0 = [n => n.praca || n.rzecz && zOb.has(n.k), n => n.link || zOb.has(n.k), n => n.rzecz].map(f => nowe0.findIndex(f)).find(i => i >= 0); if (i0 > 0) rzeczy.unshift(...rzeczy.splice(i0, 1));
    const karty = zKreska(rzeczy, (n, nowe, i) => cnKarta(n, nowe, !i)), wiersze = zKreska(wersje, cnWiersz);
    root.replaceChildren(...[
      !rzeczy.length && !wersje.length ? h('p', { class: 'wr-wstep', text: guests.list ? t('Przez ostatnie dwa tygodnie nic nowego tu nie przybyło.') : t('Zaglądam do domu…') }) : null,
      h('div', { class: 'cn-obie' },
        rzeczy.length ? h('section', { class: 'cn-rz' }, h('h3', null, t('Weź w rękę'), h('small', { text: ile ? tn(ile, 'nowa rzecz od ostatniego razu', 'nowe rzeczy od ostatniego razu', 'nowych rzeczy od ostatniego razu') : miejsceJa ? t('od ostatniego razu nic nie przybyło') : t('ostatnie dwa tygodnie') })),
          h('div', { class: 'wr-s cn-s' }, karty[0]), karty[1] ? [kreska(), h('div', { class: 'wr-s cn-s' }, karty[1])] : null) : null,
        wersje.length ? h('section', { class: 'cn-we' }, h('h3', null, t('Nowe wersje')), h('ul', { class: 'cn-l' }, wiersze[0]), wiersze[1] ? [kreska(), h('ul', { class: 'cn-l' }, wiersze[1])] : null) : null),
      h('p', { class: 'cn-dane' }, h('button', { class: 'btn mini ghost', type: 'button', onclick: e => snapInfo(e.currentTarget) }, icon('info', 13), t('Skąd są dane'))),
    ].filter(Boolean));
    root.scrollTop = top; clearTimeout(obrazy); obrazy = setTimeout(() => { const l = [...root.querySelectorAll('.cn-kb')].filter(e => { const i = e.querySelector('.pr-ob img'); return i && i.naturalWidth > 40; }).map(e => e.dataset.nowe).filter(k => !k.startsWith('tu:')); if (l.length) lsSet(KEY_CN_OB, JSON.stringify([...new Set([...l, ...zOb])].slice(0, 60))); }, 12000);
    const ost = Math.max(0, ...rzeczy.map(n => n.kiedy), ...wersje.map(n => n.kiedy));
    if (!c.podglad && miejsceJa && ost) { clearTimeout(zegar); zegar = setTimeout(() => { if (zywe && !document.hidden && root.offsetWidth) cnWidzial(ost); }, 1500); } // seen, not only opened behind another tab
  }
  RZ.rysuj.add(rysuj); PRACE.rysuj.add(rysuj); PULPITY.rysuj.add(rysuj);
  const wraca = () => { if (!document.hidden) { bylo = ''; rysuj(); } };
  document.addEventListener('visibilitychange', wraca);
  c.onDispose(() => { zywe = false; clearTimeout(zegar); clearTimeout(obrazy); RZ.rysuj.delete(rysuj); PRACE.rysuj.delete(rysuj); PULPITY.rysuj.delete(rysuj); document.removeEventListener('visibilitychange', wraca); });
  rysuj(); rzUczestnicy(); rzCzytaj(60e3); praceCzytaj(); readGuests().then(rysuj);
  (miejsceJa === null ? askDoor() : Promise.resolve()).then(rysuj);
}
Object.assign(TYPES, {
  nowe: { group: 'all', key: 'nowe', live: true, liveKey: () => ['nowe'], fill: true, noZoom: true, name: 'Co nowego', glyph: 't_nowe',
    desc: 'Co przybyło w Jaskini, z obrazem: prace, narzędzia, gry i ona sama. Klik bierze rzecz do ręki, chorągiewka zostawia słowo o niej.', render: renderCoNowego },
});
document.head.append(h('style', { id: 'jk-cn-styl', text: `
.cn h3{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;margin:0 0 10px;font:800 17px var(--font-display);letter-spacing:.01em}.cn h3 small{font:400 13px var(--font-text,inherit);color:var(--ink-3);letter-spacing:0}
.cn a.cn-k,.cn a.cn-k:hover{text-decoration:none;color:inherit}
.cn-obie{display:grid;gap:30px 26px}.cn-rz,.cn-we{min-width:0}
.cn-kb{position:relative;display:grid;min-width:0}.cn-kb .wr-k{height:100%}
.cn-z{font-size:13px;line-height:1.42;color:var(--ink-2);display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden;text-wrap:pretty}
.cn-k .wr-t{gap:4px;flex:1;grid-template-rows:auto 1fr auto}
.cn .nowe b::before{content:'';display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--hand);margin-right:7px;vertical-align:.12em}
.cn-fl{position:absolute;top:8px;right:8px;width:30px;height:30px;display:grid;place-items:center;border:0;border-radius:50%;background:color-mix(in srgb,var(--plate) 90%,transparent);color:var(--ink);cursor:pointer;opacity:0;transition:opacity .14s,background .14s}
.cn-kb:hover .cn-fl,.cn-w:hover .cn-fl,.cn-fl:focus-visible,.jk.phone .cn-fl{opacity:1}.cn-fl:hover{background:var(--hand);color:var(--plate)}.cn-fl:focus-visible{outline:2px solid var(--hand);outline-offset:2px}
.jk.phone .cn-fl{width:36px;height:36px}
.cn-kreska{display:flex;align-items:center;gap:10px;margin:18px 0 14px;font-size:12px;color:var(--ink-3)}.cn-kreska::before,.cn-kreska::after{content:'';flex:1;height:1px;background:var(--rule)}
.cn-l{list-style:none;margin:0;padding:0;display:grid;gap:4px}.cn-w{position:relative;border-radius:10px;padding:6px}.cn-w:hover{background:var(--plate)}
.cn-wk{display:grid;grid-template-columns:auto minmax(0,1fr);gap:11px;color:inherit;text-decoration:none;border-radius:8px}.cn-wk:focus-visible{outline:2px solid var(--hand);outline-offset:3px}
.cn-wt{display:grid;gap:2px;align-content:start}.cn-wt b{font-size:14px;line-height:1.25}.cn-wt small{font-size:12px;color:var(--ink-3)}.cn-wt .cn-z{font-size:12.5px}
.cn-w .cn-fl{top:4px;right:4px}.cn-d{margin:3px 0 0 103px;font-size:12px;color:var(--ink-3)}.jk.phone .cn-d{margin-left:85px}
.cn-d summary{cursor:pointer;width:max-content;border-radius:5px}.cn-d summary:hover{color:var(--ink)}.cn-d ul{margin:5px 0 6px;padding-left:16px;display:grid;gap:5px;color:var(--ink-2);line-height:1.4}.cn-d small{color:var(--ink-3)}
.cn-dane{margin:22px 0 4px}
@container (min-width:560px){.cn-kb.pierwsza{grid-column:1/-1}.cn-kb.pierwsza .wr-k{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr)}.cn-kb.pierwsza .wr-t{padding:clamp(12px,2.2cqw,22px);gap:clamp(5px,1cqw,9px);align-content:center;grid-template-rows:auto auto auto}
 .cn-kb.pierwsza .wr-t b{font:800 clamp(18px,2.6cqw,24px)/1.15 var(--font-display)}.cn-kb.pierwsza .cn-z{font-size:clamp(13.5px,1.6cqw,15px);line-height:1.5}}
@container (min-width:900px){.cn-obie:not(:has(> :only-child)){grid-template-columns:minmax(0,1fr) minmax(270px,330px)}.cn-we:only-child .cn-l{grid-template-columns:repeat(auto-fill,minmax(290px,1fr))}.cn-s{grid-template-columns:repeat(auto-fill,minmax(215px,1fr))}}
/* shape: in a column the picture stands beside the words, one thing under another (two columns of 60 px each broke every line, 24 Dec); the newest keeps its picture across */
@container (max-width:479.98px){.cn .cn-s{grid-template-columns:minmax(0,1fr);gap:8px}.cn-kb:not(.pierwsza) .wr-k{display:grid;grid-template-columns:minmax(0,40%) minmax(0,1fr)}.cn-kb:not(.pierwsza) .pr-ob.duza{height:100%;min-height:72px;aspect-ratio:auto}.cn-kb:not(.pierwsza) .cn-z{-webkit-line-clamp:3;font-size:12.5px}
 .cn-kb:not(.pierwsza) .cn-fl{right:auto;left:7px;top:7px}.cn-kb.pierwsza .wr-t b{font-size:17px}.cn-kb.pierwsza .cn-z{font-size:13.5px;-webkit-line-clamp:4}}
@container (min-width:480px) and (max-width:559.98px){.cn .cn-kb.pierwsza{grid-column:1/-1}.cn-kb.pierwsza .wr-t b{font-size:18px}.cn-kb.pierwsza .cn-z{font-size:14px}}
/* a low window lies down: every thing is a small picture with its name and the beginning of its sentence, side by side, the newest like the rest */
@container okno (max-height:330px){.cn .cn-s{grid-template-columns:repeat(auto-fill,minmax(min(100%,262px),1fr));gap:8px}.cn .cn-kb.pierwsza{grid-column:auto}.cn .cn-kb .wr-k{display:grid;grid-template-columns:112px minmax(0,1fr)}.cn .cn-kb .pr-ob.duza{height:100%;min-height:74px;aspect-ratio:auto}
 .cn .cn-kb .wr-t{padding:6px 9px;gap:1px;align-content:center;grid-template-rows:auto auto auto}.cn .cn-kb .wr-t b{font:700 13.5px/1.2 var(--font-text,inherit)}.cn .cn-kb .cn-z{font-size:12px;line-height:1.35;-webkit-line-clamp:2}.cn .cn-kb .wr-t small{font-size:11px}.cn .cn-kb .cn-fl{right:auto;left:7px;top:7px}.cn h3{font-size:14px;margin-bottom:6px}.cn .cn-obie{gap:12px 18px}}
@container okno (max-height:430px) and (max-width:480px){.cn .cn-kb.pierwsza .wr-k{display:grid;grid-template-columns:minmax(0,40%) minmax(0,1fr)}.cn .cn-kb.pierwsza .pr-ob.duza{height:100%;min-height:72px;aspect-ratio:auto}.cn .cn-kb.pierwsza .wr-t b{font-size:15px}.cn .cn-kb.pierwsza .cn-z{font-size:12.5px;-webkit-line-clamp:3}}
.jk-snap .snap-n{font-style:normal;font-size:11px;font-weight:650;color:var(--hand);white-space:nowrap}
` }));
