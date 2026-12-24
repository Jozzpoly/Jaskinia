// Sekwencja GIF Makera bez DOM: kolejność klatek, wyrzucone i historia kroków (24 XII 2026, linia Opus Code).
// Wyrzucona klatka zostaje w kolejności na swoim miejscu, tylko się nie liczy; dzięki temu wraca tam, skąd wyszła,
// a plik na dysku i lista wczytanych zostają nietknięte. Klatką jest dowolny obiekt: porównujemy tożsamość, nie treść.
// Każda zmiana daje nowy układ, a brak zmiany oddaje ten sam obiekt, więc historia nie zbiera pustych kroków.

export const LIMIT_KROKOW = 100;

export function uklad(kolejnosc = [], wylaczone = [], grupa = '') {
  return Object.freeze({ kolejnosc: Object.freeze([...kolejnosc]), wylaczone: Object.freeze([...new Set(wylaczone)]), grupa });
}

export function indeksyWlaczonych(u) {
  const poza = new Set(u.wylaczone);
  return u.kolejnosc.flatMap((klatka, i) => (poza.has(klatka) ? [] : [i]));
}

export function wlaczone(u) {
  return indeksyWlaczonych(u).map((i) => u.kolejnosc[i]);
}

export function przesunKlatke(u, z, na) {
  const ile = u.kolejnosc.length;
  if (!Number.isInteger(z) || !Number.isInteger(na) || z < 0 || na < 0 || z >= ile || na >= ile || z === na) return u;
  const kolejnosc = [...u.kolejnosc];
  const [klatka] = kolejnosc.splice(z, 1);
  kolejnosc.splice(na, 0, klatka);
  return uklad(kolejnosc, u.wylaczone, u.grupa);
}

// Ostatniej włączonej DOBREJ klatki nie da się wyrzucić, żeby z dobrego materiału nie dało się jednym ruchem zrobić pustego GIF-a.
// Uszkodzoną wolno wyrzucić zawsze: bez tego nie byłoby z niej wyjścia.
export function mozeWyrzucic(u, klatka, dobra = () => true) {
  if (!u.kolejnosc.includes(klatka) || u.wylaczone.includes(klatka)) return false;
  return !dobra(klatka) || wlaczone(u).some((inna) => inna !== klatka && dobra(inna));
}

export function wyrzucKlatke(u, klatka, dobra) {
  return mozeWyrzucic(u, klatka, dobra) ? uklad(u.kolejnosc, [...u.wylaczone, klatka], u.grupa) : u;
}

export function wrocKlatke(u, klatka) {
  return u.wylaczone.includes(klatka) ? uklad(u.kolejnosc, u.wylaczone.filter((inna) => inna !== klatka), u.grupa) : u;
}

// Inna grupa albo sortowanie po nazwach: nowa kolejność, a to, co wyrzucone, zostaje wyrzucone.
export function ulozWedlug(u, kolejnosc, grupa = u.grupa) {
  const taSama = grupa === u.grupa && kolejnosc.length === u.kolejnosc.length && kolejnosc.every((klatka, i) => klatka === u.kolejnosc[i]);
  return taSama ? u : uklad(kolejnosc, u.wylaczone, grupa);
}

// Gdzie stanąć, gdy klatka `od` przestała się liczyć: następna włączona, a gdy jej nie ma, poprzednia; -1, gdy nie ma żadnej.
export function najblizszaWlaczona(u, od) {
  const wolne = indeksyWlaczonych(u);
  return wolne.find((i) => i >= od) ?? wolne.at(-1) ?? -1;
}

export function nowaHistoria(limit = LIMIT_KROKOW) {
  let wstecz = [], naprzod = [];
  return Object.freeze({
    get moznaCofnac() { return wstecz.length > 0; },
    get moznaPonowic() { return naprzod.length > 0; },
    // `przed` i `po` to układy sprzed i po ruchu; ruch, który nic nie zmienił, nie jest krokiem i nie kasuje „ponów”
    zapisz(przed, po) {
      if (przed === po) return false;
      wstecz.push(przed);
      if (wstecz.length > limit) wstecz.shift();
      naprzod = [];
      return true;
    },
    cofnij(teraz) {
      if (!wstecz.length) return null;
      naprzod.push(teraz);
      return wstecz.pop();
    },
    ponow(teraz) {
      if (!naprzod.length) return null;
      wstecz.push(teraz);
      return naprzod.pop();
    },
    wyczysc() { wstecz = []; naprzod = []; },
  });
}
