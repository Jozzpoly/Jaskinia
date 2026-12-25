// Praca wie, czego używa, a rzecz użyta wie, kto jej używa (24 XII 2026, Opus Code). Jozz, 6 XI: „podłączenie jedno do durgiego powinno być drobnostką”,
// 19 XII o narzędziach, które współpracują: „to powinnobyć jakoś dziedziczone przez sam fakt architektury i fundamentuw jaskini”.
// Auto trzyma w scenie id mapy, po której jeździ, i id modeli, z których jest zbudowane. Następna gra będzie trzymać coś innego i pod inną nazwą. Nikt nie ma
// tego dopisywać drugi raz: dom czyta scenę przy zapisie i wpisuje to do spisu odniesień jako „uzywa”. Mapa mówi więc, co na niej stoi, a model, w czym siedzi.
//
// Źródłem zostaje scena. „uzywa” nie jest cechą rzeczy: to wiersz spisu policzony ze sceny, jak cały spis z dziennika, więc nie ma czego przenosić, poprawiać
// ręką ani rozjechać ze sceną. Prace sprzed tej zmiany dom przeczytał raz (srodowisko.mjs, konstruktor) i żadnej z nich nie zapisał od nowa.
//
// Użycie to osobny tekst, który cały jest id: wartość albo nazwa pola. Id w środku zdania i w linku to wzmianka, nie użycie.
// Do spisu idą tylko id rzeczy, które w domu są: gra, która swoim częściom daje losowe napisy tej samej długości, nie zostawia tam nic.
// Kto co widzi, rozstrzyga odczyt (srodowisko.mjs, uzywane i wskazujaNa): piszący nie dowiaduje się tą drogą niczego.
export const UZYWA = 'uzywa';
export const UZYWA_NAJWIECEJ = 64; // tyle rzeczy jednej pracy trzyma spis; każda to cztery wiersze zapisu, ale tylko wtedy, gdy dochodzi albo ubywa. Ile stoi w scenie ponad to, mówi praca (uzywa_wiecej); tamte rzeczy o niej nie wiedzą
const KANDYDATOW = 2000, ID_W_SCENIE = /"([0-9a-z]{26})"/g;
// Scena jako tekst JSON: napis w cudzysłowie bez niczego obok. W dłuższym tekście cudzysłów jest poprzedzony ukośnikiem, więc tam nie pasuje.
export function uzyteWStanie(json) {
  const wynik = new Set();
  if (typeof json === 'string') for (const m of json.matchAll(ID_W_SCENIE)) { wynik.add(m[1]); if (wynik.size >= KANDYDATOW) break; }
  return [...wynik];
}
