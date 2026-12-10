// Odczucie (mięsistość): z kinematyki gestu do parametrów, które mówią, jak rzecz reaguje w ręce
// (10 XII 2026, budowniczy linii Fable). Status: próba (TYMCZASOWE.md).
// Umowa: twarz/przestrzen/PROJEKT.md § 7 i § 10. Sprawdzian: worker/przestrzen-odczucie.test.mjs.
//
// Czysty moduł: bez DOM, bez Math.random, bez zegara. Czas zawsze przychodzi jako argument (`czas`, ms, niemalejący
// dla jednej instancji; cofnięcie czasu jest ignorowane). Nic tu nie rysuje: rysujący woła `dla(id, czas)` i nakłada
// zwrócone liczby NA swój układ.
//
// ZASADA: każdy efekt ma przyczynę w geście i znika, gdy przyczyna jest zerowa (nie ma "animacji dla animacji").
//   przysiad     wciśnięcie                      -> skala < 1, dopóki ręka nie ruszy rzeczy
//   uniesienie   niesienie (prędkość ręki)       -> skala > 1 i cień; wraca przy puszczeniu
//   przechyl     miejsce chwytu (u, v) i prędkość -> obrot (jak silnik ręki), przechylX/Y (pochylenie w ruchu)
//   ugiecie      styk: głębokość i prędkość       -> sąsiad ugina się od strony styku, wraca sprężyście
//   osiadanie    puszczenie z prędkością          -> przestrzelenie rośnie z prędkością; bezruch nie przestrzela
//   blysk        przyleganie: prędkość zbliżania  -> rozjaśnienie wspólnej krawędzi (wolne: ledwo widać)
//   fala         przejście: odległość od gestu    -> opóźnienie startu (ms) rośnie z odległością
//   pyl          uderzenie (domyślnie wyłączony)  -> drobiny: liczba, kierunek i prędkość z uderzenia
//   rozciagniecie (domyślnie wyłączone, eksperyment) przyspieszenie niesionej -> wydłużenie wzdłuż przyspieszenia
//
// Pokrętła: moduł czyta je WYŁĄCZNIE przez wstrzyknięte `pokretlo(nazwa)`; gdy ta oddaje undefined (albo coś, co nie
// jest liczbą/boolean), bierze wartość z TABELA_ODCZUCIA. Ta sama tabela jest źródłem deklaracji w public/pokretla.mjs
// (tamten plik jest serwowany przeglądarce i nie może importować z twarz/, więc deklaracje stoją w nim wprost, a
// worker/przestrzen-odczucie.test.mjs pilnuje, żeby się nie rozjechały).
//
// Czas wewnętrzny: stała siatka KROK_MS = 4 ms. Stan dochodzi do żądanego `czas` krokami siatki, więc wynik nie zależy
// od tego, jak często ktoś woła `dla` (te same zdarzenia -> ten sam wynik co do bitu).

export const KROK_MS = 4;
// Twarde granice WYJŚCIA (nic nie wyleci z ekranu, niezależnie od pokręteł i prędkości).
export const GRANICE = Object.freeze({
  skalaMin: 0.9, skalaMax: 1.15, cienMax: 48, obrotMax: 20, przechylMax: 20, przesuniecieMax: 24,
  ugiecieMax: 24, blyskMax: 0.8, opoznienieMax: 1200, rozciagniecieMax: 0.15, pylMax: 96, pylPredkoscMax: 700,
});
// Najdłużej, po ostatnim zdarzeniu puszczonej (nietrzymanej) rzeczy, czynne może zostać true: po tym czasie stan jest
// zerowany twardo. Przy pokrętłach domyślnych i presetach rzecz wycisza się naturalnie dużo szybciej (zob. test).
export const ZANIK_MAKS_MS = 3000;
const PROG_RUCHU = 25;      // px/s: poniżej tego niesienie nie jest jeszcze niesieniem
const NIEAKTUALNE_MS = 100; // tyle bez próbki prędkości = ręka stoi
const STYK_ZYJE_MS = 120;   // tyle trwa ugięcie bez odświeżenia stykiem
const OKNO_FALI_MS = 250;   // tyle po przejściu `dla` jeszcze podaje opóźnienie (czas na odczyt przez rysującego)
const PYL_CHLODZENIE_MS = 150;
const PYL_TLUMIENIE_MS = 160;
const PYL_ZAS = 0.18;       // prędkość drobiny jako ułamek prędkości uderzenia
const MAKS_KROKOW = 1500;   // po dłuższej przerwie nie symulujemy wstecz więcej niż 6 s (i tak wszystko spoczęło)

// ---------------------------------------------------------------------------------------------------------------
// Tabela pokręteł: JEDNO miejsce liczb. typ: 'liczba' | 'tak-nie'.
const L = (nazwa, domyslna, zakres, twarde, jednostka, opis, grupa) => ({ nazwa, typ: 'liczba', domyslna, zakres: { od: zakres[0], do: zakres[1], krok: zakres[2] }, twarde: { od: twarde[0], do: twarde[1] }, ...(jednostka ? { jednostka } : {}), grupa, opis });
const W = (nazwa, domyslna, opis, grupa) => ({ nazwa, typ: 'tak-nie', domyslna, grupa, opis });
const G = 'Odczucie / Mięsistość';
export const TABELA_ODCZUCIA = Object.freeze([
  L('odczucie.miesistosc', 1, [0, 1.5, 0.05], [0, 3], '×', 'Mięsistość: jeden suwak, który mnoży natężenie wszystkich efektów odczucia naraz. 0 znaczy, że rzeczy w ręce nie reagują wcale; 1 to Rzemiosło.', G),
  W('odczucie.przysiad', true, 'Przysiad: wciśnięta rzecz lekko siada, zanim ruszy. Przyczyna: samo wciśnięcie.', G + ' / Przysiad'),
  L('odczucie.przysiad.glebokosc', 3.5, [0, 10, 0.1], [0, 20], '%', 'O ile procent wciśnięta rzecz się zmniejsza.', G + ' / Przysiad'),
  L('odczucie.przysiad.sztywnosc', 520, [40, 1500, 10], [10, 4000], '1/s²', 'Jak szybko rzecz siada i wstaje (sztywność sprężyny).', G + ' / Przysiad'),
  L('odczucie.przysiad.tlumienie', 1, [0.15, 1.5, 0.05], [0.1, 3], '', 'Tłumienie przysiadu: 1 dochodzi bez odbicia, mniej odbija się chwilę (odbicie po puszczeniu należy do osiadania, nie tu).', G + ' / Przysiad'),
  W('odczucie.uniesienie', true, 'Uniesienie: niesiona rzecz rośnie odrobinę i dostaje cień; wraca przy puszczeniu. Przyczyna: niesienie, a siła z prędkości ręki.', G + ' / Uniesienie'),
  L('odczucie.uniesienie.wzrost', 4, [0, 12, 0.1], [0, 25], '%', 'O ile procent rośnie niesiona rzecz przy pełnej prędkości (wolniej niesiona rośnie nieco mniej).', G + ' / Uniesienie'),
  L('odczucie.uniesienie.cien', 18, [0, 48, 1], [0, 96], 'px', 'Rozmycie cienia pod niesioną rzeczą przy pełnej prędkości.', G + ' / Uniesienie'),
  L('odczucie.uniesienie.sztywnosc', 520, [40, 1500, 10], [10, 4000], '1/s²', 'Jak szybko niesiona rzecz rośnie i wraca (sztywność sprężyny).', G + ' / Uniesienie'),
  L('odczucie.uniesienie.tlumienie', 1, [0.15, 1.5, 0.05], [0.1, 3], '', 'Tłumienie uniesienia: 1 dochodzi bez odbicia (odbicie po puszczeniu należy do osiadania, nie tu).', G + ' / Uniesienie'),
  W('odczucie.przechyl', true, 'Przechył: niesiona rzecz obraca się i pochyla zależnie od miejsca, za które ją złapano, i od prędkości ręki. Chwyt za środek bez ruchu nie przechyla wcale.', G + ' / Przechył'),
  L('odczucie.przechyl.obrot_maks', 7, [0, 20, 0.5], [0, 30], '°', 'Największy obrót rzeczy niesionej za brzeg (ta sama miara co przechyl w silniku ręki).', G + ' / Przechył'),
  L('odczucie.przechyl.obrot_sila', 9, [0, 30, 0.5], [0, 60], '° na px/ms', 'Ile stopni obrotu daje ramię chwytu (ułamek rozmiaru od chwytu do środka) razy prędkość ręki w px/ms.', G + ' / Przechył'),
  L('odczucie.przechyl.kat_maks', 5, [0, 20, 0.5], [0, 30], '°', 'Największe pochylenie (przechylX, przechylY) rzeczy niesionej w kierunku ruchu.', G + ' / Przechył'),
  L('odczucie.przechyl.sztywnosc', 300, [40, 1500, 10], [10, 4000], '1/s²', 'Jak szybko przechył dochodzi do celu i wraca.', G + ' / Przechył'),
  L('odczucie.przechyl.tlumienie', 0.8, [0.15, 1.5, 0.05], [0.1, 3], '', 'Tłumienie przechyłu.', G + ' / Przechył'),
  W('odczucie.ugiecie', true, 'Ugięcie sąsiada: rzecz trącona przez niesioną ugina się od strony styku i wraca sprężyście. Przyczyna: głębokość i prędkość styku.', G + ' / Ugięcie'),
  L('odczucie.ugiecie.maks', 10, [0, 24, 0.5], [0, 40], 'px', 'Największe ugięcie sąsiada.', G + ' / Ugięcie'),
  L('odczucie.ugiecie.na_px', 0.6, [0, 2, 0.05], [0, 5], 'px na px', 'Ile pikseli ugięcia daje piksel wejścia w sąsiada.', G + ' / Ugięcie'),
  L('odczucie.ugiecie.wplyw_predkosci', 0.5, [0, 2, 0.05], [0, 5], '×', 'O ile mocniej ugina szybki styk (0: tylko głębokość).', G + ' / Ugięcie'),
  L('odczucie.ugiecie.sztywnosc', 260, [40, 1500, 10], [10, 4000], '1/s²', 'Jak szybko sąsiad się ugina i wraca.', G + ' / Ugięcie'),
  L('odczucie.ugiecie.tlumienie', 0.4, [0.15, 1.5, 0.05], [0.1, 3], '', 'Tłumienie ugięcia: mało znaczy, że sąsiad chwilę się kołysze.', G + ' / Ugięcie'),
  W('odczucie.osiadanie', true, 'Osiadanie: po puszczeniu rzecz chwilę dochodzi do miejsca, z przestrzeleniem proporcjonalnym do prędkości puszczenia. Puszczenie w bezruchu nie przestrzela.', G + ' / Osiadanie'),
  L('odczucie.osiadanie.zasieg', 10, [0, 40, 1], [0, 100], 'ms', 'Ile milisekund lotu rzecz jeszcze „chce przelecieć” po puszczeniu (przestrzelenie = prędkość × ta liczba).', G + ' / Osiadanie'),
  L('odczucie.osiadanie.skala', 1.5, [0, 5, 0.1], [0, 10], '%', 'O ile procent rzecz przestrzela skalę (zapada się poniżej 1) po puszczeniu z pełną prędkością.', G + ' / Osiadanie'),
  L('odczucie.osiadanie.maks', 12, [0, 24, 0.5], [0, 40], 'px', 'Największe przestrzelenie po puszczeniu.', G + ' / Osiadanie'),
  L('odczucie.osiadanie.sztywnosc', 420, [40, 1500, 10], [10, 4000], '1/s²', 'Jak szybko rzecz osiada.', G + ' / Osiadanie'),
  L('odczucie.osiadanie.tlumienie', 0.45, [0.15, 1.5, 0.05], [0.1, 3], '', 'Tłumienie osiadania: im mniej, tym dłużej rzecz kołysze się po puszczeniu z prędkością. Puszczona w bezruchu nie kołysze się wcale.', G + ' / Osiadanie'),
  L('odczucie.osiadanie.predkosc', 1500, [200, 4000, 50], [50, 20000], 'px/s', 'Prędkość puszczenia, od której przestrzelenie jest pełne.', G + ' / Osiadanie'),
  W('odczucie.blysk', true, 'Błysk przylegania: krótkie rozjaśnienie wspólnej krawędzi, gdy rzecz przylgnie do drugiej. Siła z prędkości zbliżania.', G + ' / Błysk'),
  L('odczucie.blysk.alfa', 0.35, [0, 0.8, 0.05], [0, 1], '', 'Największa jasność błysku (krycie białej smugi) przy pełnej prędkości zbliżania.', G + ' / Błysk'),
  L('odczucie.blysk.zanik', 160, [30, 600, 10], [10, 3000], 'ms', 'Stała czasowa gaśnięcia błysku.', G + ' / Błysk'),
  L('odczucie.blysk.predkosc', 800, [100, 3000, 50], [50, 20000], 'px/s', 'Prędkość zbliżania, od której błysk jest pełny; wolniejsze przyleganie jest ledwo widać.', G + ' / Błysk'),
  W('odczucie.fala', false, 'Fala przejścia: przy przełączniku albo suwaku stanu rzeczy ruszają kolejno, od miejsca gestu na zewnątrz. Opóźnienie rośnie z odległością rzeczy od gestu. Domyślnie wyłączona (jego słowa o fali: „zbyt dla efektu”); włącza ją preset Soczyście w oknie Strojenie.', G + ' / Fala'),
  L('odczucie.fala.ms_na_px', 0.3, [0, 1, 0.05], [0, 5], 'ms na px', 'Ile milisekund opóźnienia daje piksel odległości od miejsca gestu.', G + ' / Fala'),
  L('odczucie.fala.maks', 400, [0, 1000, 10], [0, 1200], 'ms', 'Największe opóźnienie (dalsze rzeczy nie czekają dłużej).', G + ' / Fala'),
  W('odczucie.pyl', false, 'Pył styku: drobiny z miejsca uderzenia; liczba, kierunek i prędkość z uderzenia (szybkie, głębokie uderzenie daje więcej i dalej). Domyślnie wyłączony.', G + ' / Pył'),
  L('odczucie.pyl.ile_maks', 14, [1, 40, 1], [1, 48], 'szt.', 'Największa liczba drobin z jednego uderzenia.', G + ' / Pył'),
  L('odczucie.pyl.predkosc_min', 300, [50, 2000, 50], [10, 10000], 'px/s', 'Poniżej tej prędkości zbliżania styk nie podnosi pyłu wcale.', G + ' / Pył'),
  L('odczucie.pyl.zycie', 450, [100, 1500, 25], [50, 3000], 'ms', 'Jak długo żyje drobina.', G + ' / Pył'),
  L('odczucie.pyl.rozrzut', 70, [10, 120, 5], [5, 170], '°', 'Połowa kąta stożka, w którym drobiny odbijają się od uderzenia.', G + ' / Pył'),
  W('odczucie.rozciagniecie', false, 'Rozciągnięcie (próba): niesiona rzecz wydłuża się odrobinę wzdłuż przyspieszenia ręki, przy stałej prędkości nie robi nic. Domyślnie wyłączone.', G + ' / Rozciągnięcie'),
  L('odczucie.rozciagniecie.maks', 0.05, [0, 0.15, 0.005], [0, 0.3], 'ułamek', 'Największe wydłużenie wzdłuż przyspieszenia (0,05 to pięć procent).', G + ' / Rozciągnięcie'),
  L('odczucie.rozciagniecie.przyspieszenie', 8000, [1000, 30000, 500], [100, 200000], 'px/s²', 'Przyspieszenie ręki, od którego wydłużenie jest pełne.', G + ' / Rozciągnięcie'),
]);
export const DOMYSLNE_ODCZUCIA = Object.freeze(Object.fromEntries(TABELA_ODCZUCIA.map((d) => [d.nazwa, d.domyslna])));
const POTABLICY = new Map(TABELA_ODCZUCIA.map((d) => [d.nazwa, d]));

// Presety: zestawy wartości pokręteł (liczby i nazwy z dawcy: Spokój / Rzemiosło / Soczyście, szablon Ściany z 16 XI).
// Rzemiosło to wartości domyślne. Pył zostaje wyłączony w każdym (jego słowa o powtarzalności), choć dawca włączał go w
// Soczyście. Preset to zwykła mapa nazwa -> wartość: kto ją nałoży na pokrętła, dostaje ten zestaw.
export const PRESETY_ODCZUCIA = Object.freeze({
  spokoj: Object.freeze({ nazwa: 'Spokój', wartosci: Object.freeze({
    'odczucie.miesistosc': 0.6, 'odczucie.przysiad.glebokosc': 1, 'odczucie.uniesienie.wzrost': 1.5, 'odczucie.uniesienie.cien': 8,
    'odczucie.przechyl.obrot_maks': 2, 'odczucie.przechyl.kat_maks': 1.5, 'odczucie.ugiecie.maks': 6, 'odczucie.osiadanie.zasieg': 6,
    'odczucie.osiadanie.tlumienie': 0.7, 'odczucie.blysk.alfa': 0.2, 'odczucie.fala.maks': 250, 'odczucie.pyl': false }) }),
  rzemioslo: Object.freeze({ nazwa: 'Rzemiosło', wartosci: Object.freeze({
    'odczucie.miesistosc': 1, 'odczucie.przysiad.glebokosc': 3.5, 'odczucie.uniesienie.wzrost': 4, 'odczucie.uniesienie.cien': 18,
    'odczucie.przechyl.obrot_maks': 7, 'odczucie.przechyl.kat_maks': 5, 'odczucie.ugiecie.maks': 10, 'odczucie.osiadanie.zasieg': 10,
    'odczucie.osiadanie.tlumienie': 0.45, 'odczucie.blysk.alfa': 0.35, 'odczucie.fala.maks': 400, 'odczucie.pyl': false }) }),
  soczyscie: Object.freeze({ nazwa: 'Soczyście', wartosci: Object.freeze({
    'odczucie.miesistosc': 1.15, 'odczucie.przysiad.glebokosc': 6, 'odczucie.uniesienie.wzrost': 6.5, 'odczucie.uniesienie.cien': 28,
    'odczucie.przechyl.obrot_maks': 11, 'odczucie.przechyl.kat_maks': 8, 'odczucie.ugiecie.maks': 14, 'odczucie.osiadanie.zasieg': 16,
    'odczucie.osiadanie.tlumienie': 0.3, 'odczucie.blysk.alfa': 0.5, 'odczucie.fala.maks': 600, 'odczucie.pyl': false }) }),
});

// ---------------------------------------------------------------------------------------------------------------
// Jednostki (uzgodnione z twarz/przestrzen/dom.mjs, oko 1b, 10 XII 2026): `cien` to ROZMYCIE cienia uniesienia w px
// (pokrętło odczucie.uniesienie.cien × mięsistość × wejście gestu). Rysowanie robi z niego przesunięcie w dół cien × 0,5
// (najwyżej 16 px) i rozmycie cien × 1,25 (najwyżej 40 px); `skala` to mnożnik, `dx`/`dy` piksele, kąty w stopniach.
const TOZSAMOSC = Object.freeze({
  skala: 1, cien: 0, przechylX: 0, przechylY: 0, obrot: 0, dx: 0, dy: 0,
  ugiecie: Object.freeze({ nx: 0, ny: 0, ile: 0 }), blysk: null, opoznienie: 0,
  rozciagniecie: Object.freeze({ nx: 0, ny: 0, ile: 0 }),
});
export const tozsamosc = () => TOZSAMOSC;

const liczba = (x, d = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const tnij = (x, a, b) => (x < a ? a : x > b ? b : x);
const czysty = (x) => x + 0; // zamienia -0 na 0
const ulamek = (x) => x - Math.floor(x);
const sprezyna = (s, cel, k, d, dt) => { s.v += ((cel - s.x) * k - s.v * d) * dt; s.x += s.v * dt; };
const nowaSprezyna = () => ({ x: 0, v: 0 });
const spoczela = (s, cel, ex, ev) => { if (Math.abs(s.x - cel) < ex && Math.abs(s.v) < ev) { s.x = cel; s.v = 0; return true; } return false; };

function odczytajPokretla(pokretlo) {
  const p = (nazwa) => {
    const d = POTABLICY.get(nazwa);
    let w;
    try { w = pokretlo(nazwa); } catch { w = undefined; }
    if (d.typ === 'tak-nie') return typeof w === 'boolean' ? w : d.domyslna;
    return typeof w === 'number' && Number.isFinite(w) ? tnij(w, d.twarde.od, d.twarde.do) : d.domyslna;
  };
  const sk = (n) => { const k = p(n + '.sztywnosc'), z = p(n + '.tlumienie'); return { k, d: 2 * z * Math.sqrt(k), z }; };
  const m = p('odczucie.miesistosc');
  return {
    m,
    przysiad: { on: p('odczucie.przysiad'), gl: p('odczucie.przysiad.glebokosc') / 100, ...sk('odczucie.przysiad') },
    uniesienie: { on: p('odczucie.uniesienie'), wz: p('odczucie.uniesienie.wzrost') / 100, cien: p('odczucie.uniesienie.cien'), ...sk('odczucie.uniesienie') },
    przechyl: { on: p('odczucie.przechyl'), obrotMaks: p('odczucie.przechyl.obrot_maks'), sila: p('odczucie.przechyl.obrot_sila'), kat: p('odczucie.przechyl.kat_maks'), ...sk('odczucie.przechyl') },
    ugiecie: { on: p('odczucie.ugiecie'), maks: p('odczucie.ugiecie.maks'), naPx: p('odczucie.ugiecie.na_px'), wV: p('odczucie.ugiecie.wplyw_predkosci'), ...sk('odczucie.ugiecie') },
    osiadanie: { on: p('odczucie.osiadanie'), zasieg: p('odczucie.osiadanie.zasieg'), skala: p('odczucie.osiadanie.skala') / 100, maks: p('odczucie.osiadanie.maks'), vref: p('odczucie.osiadanie.predkosc'), ...sk('odczucie.osiadanie') },
    blysk: { on: p('odczucie.blysk'), alfa: p('odczucie.blysk.alfa'), zanik: p('odczucie.blysk.zanik'), vref: p('odczucie.blysk.predkosc') },
    fala: { on: p('odczucie.fala'), msNaPx: p('odczucie.fala.ms_na_px'), maks: p('odczucie.fala.maks') },
    pyl: { on: p('odczucie.pyl'), ile: p('odczucie.pyl.ile_maks'), vmin: p('odczucie.pyl.predkosc_min'), zycie: p('odczucie.pyl.zycie'), rozrzut: p('odczucie.pyl.rozrzut') * Math.PI / 180 },
    rozc: { on: p('odczucie.rozciagniecie'), maks: p('odczucie.rozciagniecie.maks'), aref: p('odczucie.rozciagniecie.przyspieszenie') },
  };
}

// ---------------------------------------------------------------------------------------------------------------
export function utworzOdczucie({ pokretlo } = {}) {
  const czytaj = typeof pokretlo === 'function' ? pokretlo : () => undefined;
  let c = odczytajPokretla(czytaj);
  let czasCfg = null;
  const rzeczy = new Map();
  let drobiny = [];
  let rewizja = 0; // rośnie z każdym zdarzeniem: odpowiedź `dla` z tej samej chwili i rewizji jest ta sama

  const odswiez = (czas) => { if (czas !== czasCfg) { czasCfg = czas; c = odczytajPokretla(czytaj); } };
  const tykOd = (czas) => Math.floor(czas / KROK_MS);

  function nowa(czas) {
    return {
      tick: tykOd(czas), czasZd: czas, trz: false, press: false, carried: false, wasCarried: false,
      u: 0.5, v: 0.5, vx: 0, vy: 0, tv: -1e9, ax: 0, ay: 0, pvx: 0, pvy: 0, ptv: null,
      sp: nowaSprezyna(), su: nowaSprezyna(), cn: nowaSprezyna(), rz: nowaSprezyna(), tx: nowaSprezyna(), ty: nowaSprezyna(),
      dx: nowaSprezyna(), dy: nowaSprezyna(), so: nowaSprezyna(), ug: [nowaSprezyna(), nowaSprezyna()], rc: [nowaSprezyna(), nowaSprezyna()],
      ugCel: [0, 0], ugDo: -1e9, pylT: null,
      bA: 0, bPik: 0, bKr: null, bZanik: 160,
      op: 0, opDo: -1e9,
      rusza: false, wyj: null, wyjTick: -1, dlaCzas: NaN, dlaRew: -1,
    };
  }
  const biez = (id, czas) => { let it = rzeczy.get(id); if (!it) { it = nowa(czas); rzeczy.set(id, it); } return it; };

  // Jeden krok siatki: cele z gestu, potem sprężyny.
  function krok(it, t) {
    const dt = KROK_MS / 1000;
    const stale = t - it.tv > NIEAKTUALNE_MS;
    const vx = stale ? 0 : it.vx, vy = stale ? 0 : it.vy; // px/s
    const sp = Math.hypot(vx, vy);
    const m = c.m;
    let rusza = false;

    // przysiad
    {
      const e = c.przysiad;
      const cel = e.on && it.press && !it.carried ? -e.gl * m : 0;
      sprezyna(it.sp, cel, e.k, e.d, dt);
      if (!spoczela(it.sp, cel, 2e-5, 5e-4)) rusza = true;
    }
    // uniesienie i cień
    {
      const e = c.uniesienie;
      const f = it.carried ? 0.6 + 0.4 * Math.min(1, sp / 1000) : 0;
      const celS = e.on ? e.wz * m * f : 0, celC = e.on ? e.cien * m * f : 0;
      sprezyna(it.su, celS, e.k, e.d, dt);
      sprezyna(it.cn, celC, e.k, e.d, dt);
      const a = spoczela(it.su, celS, 2e-5, 5e-4), b = spoczela(it.cn, celC, 0.01, 0.2);
      if (!a || !b) rusza = true;
    }
    // przechył: obrót z chwytu i prędkości (wzór silnika ręki), pochylenie z prędkości
    {
      const e = c.przechyl;
      let cz = 0, cx = 0, cy = 0;
      if (e.on && it.carried) {
        const rx = 0.5 - it.u, ry = 0.5 - it.v, vxm = vx / 1000, vym = vy / 1000;
        cz = tnij(e.sila * (ry * vxm - rx * vym), -e.obrotMaks, e.obrotMaks) * m;
        const lx = tnij(vx / 900, -1, 1) * (0.35 + 0.65 * Math.min(1, 2 * Math.abs(rx)));
        const ly = tnij(vy / 900, -1, 1) * (0.35 + 0.65 * Math.min(1, 2 * Math.abs(ry)));
        cy = e.kat * lx * m; cx = -e.kat * ly * m;
      }
      const d = e.d;
      sprezyna(it.rz, cz, e.k, d, dt); sprezyna(it.tx, cx, e.k, d, dt); sprezyna(it.ty, cy, e.k, d, dt);
      const a = spoczela(it.rz, cz, 0.005, 0.1), b = spoczela(it.tx, cx, 0.005, 0.1), g = spoczela(it.ty, cy, 0.005, 0.1);
      if (!a || !b || !g) rusza = true;
    }
    // ugięcie od styku (wektor: kierunek od ręki do sąsiada razy ile)
    {
      const e = c.ugiecie;
      const swiezy = e.on && t < it.ugDo;
      const cx = swiezy ? it.ugCel[0] : 0, cy = swiezy ? it.ugCel[1] : 0;
      sprezyna(it.ug[0], cx, e.k, e.d, dt); sprezyna(it.ug[1], cy, e.k, e.d, dt);
      const a = spoczela(it.ug[0], cx, 0.005, 0.1), b = spoczela(it.ug[1], cy, 0.005, 0.1);
      if (!a || !b || swiezy) rusza = true;
    }
    // osiadanie (przestrzelenie położenia po puszczeniu)
    {
      const e = c.osiadanie;
      sprezyna(it.dx, 0, e.k, e.d, dt); sprezyna(it.dy, 0, e.k, e.d, dt); sprezyna(it.so, 0, e.k, e.d, dt);
      const a = spoczela(it.dx, 0, 0.005, 0.2), b = spoczela(it.dy, 0, 0.005, 0.2), g = spoczela(it.so, 0, 2e-5, 5e-4);
      if (!a || !b || !g) rusza = true;
    }
    // rozciągnięcie z przyspieszenia
    {
      const e = c.rozc;
      let cx = 0, cy = 0;
      if (e.on && it.carried) {
        const a = Math.hypot(it.ax, it.ay);
        if (a > 1e-9) { const ile = e.maks * m * Math.min(1, a / e.aref); cx = it.ax / a * ile; cy = it.ay / a * ile; }
      }
      sprezyna(it.rc[0], cx, 300, 2 * 0.8 * Math.sqrt(300), dt); sprezyna(it.rc[1], cy, 300, 2 * 0.8 * Math.sqrt(300), dt);
      const a = spoczela(it.rc[0], cx, 2e-4, 5e-3), b = spoczela(it.rc[1], cy, 2e-4, 5e-3);
      if (!a || !b) rusza = true;
    }
    // błysk: szybkie narastanie do piku, potem zanik wykładniczy
    if (it.bPik > 0) {
      it.bA += (it.bPik - it.bA) * (1 - Math.exp(-KROK_MS / 40));
      if (it.bA >= it.bPik * 0.95) it.bPik = 0;
      rusza = true;
    } else if (it.bA > 0) {
      it.bA *= Math.exp(-KROK_MS / it.bZanik);
      if (it.bA < 0.003) { it.bA = 0; it.bKr = null; } else rusza = true;
    }
    // opóźnienie fali
    if (it.opDo > t) rusza = true; else it.op = 0;
    it.rusza = rusza;
  }

  function dojdz(it, czas) {
    let cel = tykOd(czas);
    if (cel <= it.tick) return;
    if (cel - it.tick > MAKS_KROKOW) it.tick = cel - MAKS_KROKOW;
    while (it.tick < cel) {
      it.tick++;
      const t = it.tick * KROK_MS;
      if (!it.trz && t - it.czasZd > ZANIK_MAKS_MS) { wyzeruj(it); continue; }
      krok(it, t);
    }
  }
  function wyzeruj(it) {
    for (const s of [it.sp, it.su, it.cn, it.rz, it.tx, it.ty, it.dx, it.dy, it.so, ...it.ug, ...it.rc]) { s.x = 0; s.v = 0; }
    it.bA = 0; it.bPik = 0; it.bKr = null; it.op = 0; it.opDo = -1e9; it.ugDo = -1e9; it.rusza = false;
  }
  const wSpoczynku = (it, t) => !it.trz && !it.rusza && it.bA === 0 && it.bPik === 0 && it.opDo <= t && it.ugDo <= t;

  function wyjscie(it) {
    const mag = (a, b, maks) => {
      const ile = Math.hypot(a, b);
      if (ile < 1e-7) return TOZSAMOSC.ugiecie;
      const k = Math.min(ile, maks);
      return { nx: czysty(a / ile), ny: czysty(b / ile), ile: czysty(k) };
    };
    const kr = it.bKr, a = Math.min(it.bA, GRANICE.blyskMax);
    return {
      skala: czysty(tnij(1 + it.sp.x + it.su.x + it.so.x, GRANICE.skalaMin, GRANICE.skalaMax)),
      cien: czysty(tnij(it.cn.x, 0, GRANICE.cienMax)),
      przechylX: czysty(tnij(it.tx.x, -GRANICE.przechylMax, GRANICE.przechylMax)),
      przechylY: czysty(tnij(it.ty.x, -GRANICE.przechylMax, GRANICE.przechylMax)),
      obrot: czysty(tnij(it.rz.x, -GRANICE.obrotMax, GRANICE.obrotMax)),
      dx: czysty(tnij(it.dx.x, -GRANICE.przesuniecieMax, GRANICE.przesuniecieMax)),
      dy: czysty(tnij(it.dy.x, -GRANICE.przesuniecieMax, GRANICE.przesuniecieMax)),
      ugiecie: mag(it.ug[0].x, it.ug[1].x, GRANICE.ugiecieMax),
      blysk: kr && a > 0 ? { krawedz: kr, alfa: czysty(a) } : null,
      opoznienie: czysty(Math.min(it.op, GRANICE.opoznienieMax)),
      rozciagniecie: mag(it.rc[0].x, it.rc[1].x, GRANICE.rozciagniecieMax),
    };
  }

  // --- zdarzenia -------------------------------------------------------------------------------------------------
  function wejscie(czas) { czas = liczba(czas, 0); odswiez(czas); rewizja++; return czas; }

  function wcisniecie({ id, u, v, czas } = {}) {
    czas = wejscie(czas); if (c.m === 0) return;
    const it = biez(id, czas); dojdz(it, czas);
    it.trz = true; it.press = true; it.carried = false; it.wasCarried = false;
    it.u = tnij(liczba(u, 0.5), 0, 1); it.v = tnij(liczba(v, 0.5), 0, 1);
    it.vx = 0; it.vy = 0; it.tv = -1e9; it.ptv = null; it.ax = 0; it.ay = 0;
    it.czasZd = czas;
  }

  function niesienie({ id, vx, vy, czas } = {}) {
    czas = wejscie(czas); if (c.m === 0) return;
    vx = liczba(vx); vy = liczba(vy);
    let it = rzeczy.get(id);
    const szybkosc = Math.hypot(vx, vy);
    if (!it) { if (szybkosc < PROG_RUCHU) return; it = biez(id, czas); }
    dojdz(it, czas);
    if (!it.trz) { if (szybkosc < PROG_RUCHU) return; it.trz = true; it.press = true; it.u = 0.5; it.v = 0.5; }
    // przyspieszenie (wygładzone) do próby „rozciągnięcie”
    if (it.ptv !== null && czas > it.ptv) {
      const dts = Math.max(KROK_MS, czas - it.ptv) / 1000, w = 1 - Math.exp(-dts / 0.06);
      it.ax += ((vx - it.pvx) / dts - it.ax) * w; it.ay += ((vy - it.pvy) / dts - it.ay) * w;
    }
    it.pvx = vx; it.pvy = vy; it.ptv = czas;
    it.vx = vx; it.vy = vy; it.tv = czas; it.czasZd = czas;
    if (!it.carried && szybkosc >= PROG_RUCHU) { it.carried = true; it.wasCarried = true; }
  }

  function styk({ id, nx, ny, glebokosc, v, czas, x, y } = {}) {
    czas = wejscie(czas); if (c.m === 0) return;
    const gl = Math.max(0, liczba(glebokosc)), pr = Math.max(0, liczba(v));
    nx = liczba(nx); ny = liczba(ny);
    const dl = Math.hypot(nx, ny);
    if (dl < 1e-9 || gl === 0) return; // brak kierunku albo zerowa głębokość: żadnego ugięcia, żadnego pyłu
    nx /= dl; ny /= dl;
    const e = c.ugiecie;
    if (e.on) {
      const it = biez(id, czas); dojdz(it, czas);
      const ile = Math.min(e.maks, gl * e.naPx * (1 + e.wV * Math.min(1, pr / 1000))) * c.m;
      it.ugCel[0] = nx * ile; it.ugCel[1] = ny * ile; it.ugDo = czas + STYK_ZYJE_MS; it.czasZd = czas;
    }
    const p = c.pyl;
    if (p.on && pr >= p.vmin) {
      const it = biez(id, czas); dojdz(it, czas);
      if (it.pylT === null || czas - it.pylT >= PYL_CHLODZENIE_MS) {
        it.pylT = czas;
        const s = tnij((pr - p.vmin) / Math.max(1, 3 * p.vmin), 0, 1);
        const n = Math.round(p.ile * c.m * (0.15 + 0.85 * s) * Math.min(1, 0.3 + gl / 6));
        const baza = Math.atan2(-ny, -nx), faza = ulamek(pr * 0.0137 + gl * 0.173 + nx * 0.31 + ny * 0.77);
        for (let i = 0; i < n; i++) {
          const a = baza + (ulamek(faza + i * 0.61803398875) - 0.5) * 2 * p.rozrzut;
          const w = Math.min(GRANICE.pylPredkoscMax, pr * PYL_ZAS * (0.5 + 0.5 * ulamek(faza * 7.1 + i * 0.381966)));
          drobiny.push({ x: liczba(x), y: liczba(y), vx: Math.cos(a) * w, vy: Math.sin(a) * w, t0: czas, zycie: p.zycie * (0.6 + 0.4 * ulamek(faza * 3.3 + i * 0.7548776662)) });
        }
        if (drobiny.length > GRANICE.pylMax) drobiny = drobiny.slice(drobiny.length - GRANICE.pylMax);
      }
    }
  }

  function przyleganie({ id, krawedz, v, czas } = {}) {
    czas = wejscie(czas); if (c.m === 0 || !c.blysk.on) return;
    if (!['n', 's', 'e', 'w'].includes(krawedz)) return;
    const w = tnij(Math.max(0, liczba(v)) / c.blysk.vref, 0, 1);
    const pik = c.blysk.alfa * c.m * Math.pow(w, 1.5);
    if (pik < 0.004) return;
    const it = biez(id, czas); dojdz(it, czas);
    it.bPik = Math.max(pik, it.bA); it.bKr = krawedz; it.bZanik = c.blysk.zanik; it.czasZd = czas;
  }

  function puszczenie({ id, vx, vy, czas } = {}) {
    czas = wejscie(czas);
    const it = rzeczy.get(id); if (!it) return;
    dojdz(it, czas);
    if (!it.trz) return;
    vx = liczba(vx); vy = liczba(vy);
    const sp = Math.hypot(vx, vy), e = c.osiadanie;
    // przestrzelenie z prędkości puszczenia: kopnięcie położenia i skali, sprężyny wracają niedotłumione; w bezruchu zero
    if (e.on && it.wasCarried && sp > 0) {
      const om = Math.sqrt(e.k), maxV = e.maks * om, w = tnij(sp / e.vref, 0, 1);
      it.dx.v += tnij(vx * e.zasieg / 1000 * om * c.m, -maxV, maxV);
      it.dy.v += tnij(vy * e.zasieg / 1000 * om * c.m, -maxV, maxV);
      it.so.v -= w * e.skala * om * c.m;
    }
    it.trz = false; it.press = false; it.carried = false; it.czasZd = czas; it.rusza = true;
  }

  function przejscie({ t, x, y, czas, rzeczy: lista } = {}) {
    czas = wejscie(czas); if (c.m === 0 || !c.fala.on) return;
    if (x === null || x === undefined || y === null || y === undefined || !Array.isArray(lista)) return;
    x = liczba(x); y = liczba(y);
    const skala = t === 'suwak' ? 0.5 : 1;
    for (const r of lista) {
      if (!r) continue;
      const d = Math.hypot(liczba(r.x) - x, liczba(r.y) - y);
      const op = Math.min(c.fala.maks, d * c.fala.msNaPx) * c.m * skala;
      if (op <= 0) continue;
      const it = biez(r.id, czas); dojdz(it, czas);
      it.op = op; it.opDo = czas + OKNO_FALI_MS; it.czasZd = czas;
    }
  }

  function dla(id, czas) {
    const it = rzeczy.get(id);
    if (!it) return TOZSAMOSC;
    if (it.dlaCzas === czas && it.dlaRew === rewizja) return it.wyj; // ta sama klatka, nic się nie zdarzyło
    czas = liczba(czas, 0); odswiez(czas);
    dojdz(it, czas);
    if (wSpoczynku(it, it.tick * KROK_MS)) { rzeczy.delete(id); return TOZSAMOSC; }
    if (it.wyjTick !== it.tick) { it.wyj = wyjscie(it); it.wyjTick = it.tick; }
    it.dlaCzas = czas; it.dlaRew = rewizja;
    return it.wyj;
  }

  function czynne(czas) {
    czas = liczba(czas, 0); odswiez(czas);
    let tak = false;
    for (const [id, it] of rzeczy) {
      dojdz(it, czas);
      if (wSpoczynku(it, it.tick * KROK_MS)) { rzeczy.delete(id); continue; }
      tak = true;
    }
    if (!tak) { for (const d of drobiny) if (czas - d.t0 < d.zycie && czas >= d.t0) { tak = true; break; } }
    return tak;
  }

  function pyl(czas) {
    czas = liczba(czas, 0);
    if (!drobiny.length) return [];
    if (!c.pyl.on) { drobiny = []; return []; }
    const wyn = [];
    drobiny = drobiny.filter((d) => czas - d.t0 < d.zycie);
    for (const d of drobiny) {
      const wiek = czas - d.t0;
      if (wiek < 0) continue;
      const tau = PYL_TLUMIENIE_MS, e = Math.exp(-wiek / tau);
      wyn.push({ x: czysty(d.x + d.vx * tau / 1000 * (1 - e)), y: czysty(d.y + d.vy * tau / 1000 * (1 - e)), vx: czysty(d.vx * e), vy: czysty(d.vy * e), zycie: czysty(1 - wiek / d.zycie) });
    }
    return wyn;
  }

  function zapomnij(id) { rzeczy.delete(id); }
  // Wymusza ponowne przeczytanie pokręteł (np. po nałożeniu presetu), także dla tego samego `czas`.
  function przeladuj() { rewizja++; czasCfg = null; c = odczytajPokretla(czytaj); }

  return { wcisniecie, niesienie, styk, przyleganie, puszczenie, przejscie, dla, czynne, pyl, zapomnij, przeladuj };
}
